-- =============================================================================
-- 0900 · WhatsApp: cola de envíos, recordatorios, estados (webhook) y bandeja
-- Toda la lógica de "a quién, cuándo y cuántas veces" vive aquí para que sea
-- verificable con pruebas y no dependa del código del servidor.
-- Estas funciones solo las ejecuta el servidor (rol dueño); no están expuestas a la API.
-- =============================================================================

alter table public.messages add column locked_at timestamptz;
alter table public.messages add column attempts int not null default 0;
create index messages_queue_idx on public.messages (status, scheduled_for) where status = 'en_cola';
create index messages_phone_idx on public.messages (phone_e164, created_at desc);

-- Orden de estados para no "retroceder" (un 'entregado' tardío no pisa un 'leído').
create or replace function public.message_status_rank(s public.message_status)
returns int
language sql
immutable
set search_path = ''
as $$
  select case s when 'en_cola' then 0 when 'enviado' then 1 when 'entregado' then 2 when 'leido' then 3
                when 'fallido' then -1 when 'recibido' then 0 end;
$$;

-- ¿La hora local del invitado está dentro de la ventana permitida de la boda?
create or replace function public.within_reminder_window(p_now timestamptz, p_tz text, p_window jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (p_now at time zone p_tz)::time
         between coalesce((p_window ->> 'from')::time, '09:00') and coalesce((p_window ->> 'to')::time, '20:00');
$$;

-- ---------------------------------------------------------------------------
-- Cola de mensajes (invitaciones y otros envíos con plantilla)
-- ---------------------------------------------------------------------------

-- Toma hasta p_limit mensajes listos para enviar y los bloquea (seguro con varios procesos a la vez).
create or replace function public.claim_due_messages(p_now timestamptz, p_limit int default 100)
returns setof public.messages
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return query
  update public.messages m set locked_at = p_now, attempts = m.attempts + 1
  where m.id in (
    select x.id from public.messages x
    where x.status = 'en_cola' and x.direction = 'saliente' and x.channel = 'whatsapp_api'
      and coalesce(x.scheduled_for, x.created_at) <= p_now
      and (x.locked_at is null or x.locked_at < p_now - interval '5 minutes')
      and x.reminder_job_id is null
    order by coalesce(x.scheduled_for, x.created_at)
    limit p_limit
    for update skip locked
  )
  returning m.*;
end;
$$;

-- Resultado del envío de un mensaje de la cola.
create or replace function public.complete_message(p_id uuid, p_wa_id text, p_error text default null, p_now timestamptz default now())
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_group uuid;
  v_purpose public.wa_template_purpose;
begin
  perform set_config('app.actor_type', 'system', true);
  if p_error is null then
    update public.messages
      set status = 'enviado', wa_message_id = p_wa_id, sent_at = p_now, locked_at = null, error_code = null, error_detail = null
      where id = p_id
      returning group_id, (select t.purpose from public.wa_templates t where t.id = template_id) into v_group, v_purpose;
    if v_group is not null and coalesce(v_purpose, 'invitacion') = 'invitacion' then
      update public.guest_groups set invitation_sent_at = coalesce(invitation_sent_at, p_now) where id = v_group;
    end if;
  else
    update public.messages
      set status = case when attempts >= 3 then 'fallido'::public.message_status else 'en_cola'::public.message_status end,
          error_detail = left(p_error, 500), locked_at = null,
          scheduled_for = p_now + make_interval(mins => 2 * attempts)
      where id = p_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Recordatorios automáticos (Control Total y Concierge)
-- ---------------------------------------------------------------------------

-- Crea los trabajos que ya tocan: una fila por (regla, grupo) — el índice único impide duplicados.
-- Solo grupos pendientes, con teléfono, con invitación enviada y sin baja; solo bodas con la función
-- de recordatorios, enviadas, abiertas y con fecha límite futura.
create or replace function public.plan_reminder_jobs(p_now timestamptz)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  perform set_config('app.actor_type', 'system', true);
  insert into public.reminder_jobs (rule_id, group_id, wedding_id, run_after)
  select rr.id, g.id, w.id, w.rsvp_deadline - make_interval(days => rr.days_before_deadline)
  from public.reminder_rules rr
  join public.weddings w on w.id = rr.wedding_id
  join public.guest_groups g on g.wedding_id = w.id
  join public.rsvps r on r.group_id = g.id
  where rr.is_active
    and public.feature_enabled(w.features -> 'wa_reminders')
    and w.status = 'enviada'
    and not w.is_demo
    and not public.wedding_is_closed(w)
    and w.rsvp_deadline is not null
    and p_now < w.rsvp_deadline
    and w.rsvp_deadline - make_interval(days => rr.days_before_deadline) <= p_now
    and r.status = 'pendiente'
    and g.phone_e164 is not null
    and g.opted_out_at is null
    and g.invitation_sent_at is not null
  on conflict (rule_id, group_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Toma los recordatorios que se pueden enviar AHORA y descarta los que ya no aplican.
--  · Ya respondió / se dio de baja / boda cerrada / pasó la fecha límite → 'omitido'
--  · Fuera del horario permitido en la zona del invitado → se queda 'programado' (siguiente pasada)
--  · Listo → 'enviando' (bloqueado) y se devuelve
create or replace function public.claim_due_reminders(p_now timestamptz, p_limit int default 100)
returns table (
  job_id uuid, group_id uuid, wedding_id uuid, template_id uuid, phone_e164 text, token text,
  display_name text, couple_title text, rsvp_deadline timestamptz, timezone text, language text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform set_config('app.actor_type', 'system', true);

  update public.reminder_jobs j set status = 'omitido', last_error = 'ya_no_aplica'
  from public.guest_groups g, public.rsvps r, public.weddings w
  where j.status = 'programado' and j.run_after <= p_now
    and g.id = j.group_id and r.group_id = j.group_id and w.id = j.wedding_id
    and (r.status <> 'pendiente' or g.opted_out_at is not null or g.phone_e164 is null
         or public.wedding_is_closed(w) or p_now >= w.rsvp_deadline
         or not public.feature_enabled(w.features -> 'wa_reminders'));

  return query
  with due as (
    select j.id
    from public.reminder_jobs j
    join public.guest_groups g on g.id = j.group_id
    join public.weddings w on w.id = j.wedding_id
    join public.reminder_rules rr on rr.id = j.rule_id
    where j.status = 'programado' and j.run_after <= p_now
      and j.attempts < rr.max_attempts
      and public.within_reminder_window(p_now, coalesce(g.timezone, w.timezone), w.reminder_window)
    order by j.run_after
    limit p_limit
    for update of j skip locked
  ), claimed as (
    update public.reminder_jobs j set status = 'enviando', locked_at = p_now, attempts = j.attempts + 1
    from due where j.id = due.id
    returning j.*
  )
  select c.id, g.id, w.id, rr.template_id, g.phone_e164, g.token, g.display_name,
         coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')),
         w.rsvp_deadline, w.timezone, coalesce(g.language, w.default_language)
  from claimed c
  join public.guest_groups g on g.id = c.group_id
  join public.weddings w on w.id = c.wedding_id
  join public.reminder_rules rr on rr.id = c.rule_id;
end;
$$;

-- Resultado del envío de un recordatorio. En error reintenta mientras queden intentos.
create or replace function public.complete_reminder(p_job_id uuid, p_wa_id text, p_body text, p_error text default null, p_now timestamptz default now())
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  j public.reminder_jobs;
  v_max int;
  v_msg uuid;
begin
  perform set_config('app.actor_type', 'system', true);
  select * into j from public.reminder_jobs where id = p_job_id for update;
  select max_attempts into v_max from public.reminder_rules where id = j.rule_id;
  if p_error is null then
    insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id,
                                 template_id, reminder_job_id, body, sent_at)
    select j.wedding_id, j.group_id, 'saliente', 'whatsapp_api', 'enviado', g.phone_e164, p_wa_id,
           (select template_id from public.reminder_rules where id = j.rule_id), j.id, p_body, p_now
    from public.guest_groups g where g.id = j.group_id
    returning id into v_msg;
    update public.reminder_jobs set status = 'enviado', message_id = v_msg, locked_at = null, last_error = null where id = p_job_id;
  else
    update public.reminder_jobs
      set status = case when j.attempts >= v_max then 'fallido'::public.job_status else 'programado'::public.job_status end,
          last_error = left(p_error, 500), locked_at = null,
          run_after = p_now + interval '30 minutes'
      where id = p_job_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Webhook de Meta: estados y mensajes entrantes
-- ---------------------------------------------------------------------------
create or replace function public.record_message_status(
  p_wa_id text, p_status text, p_at timestamptz, p_error_code text default null, p_error_detail text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_new public.message_status := case p_status
    when 'sent' then 'enviado' when 'delivered' then 'entregado' when 'read' then 'leido' when 'failed' then 'fallido'
  end;
begin
  perform set_config('app.actor_type', 'webhook', true);
  if v_new is null then
    return false;
  end if;
  update public.messages m set
    status = case
      when v_new = 'fallido' and m.status in ('en_cola', 'enviado') then v_new
      when public.message_status_rank(v_new) > public.message_status_rank(m.status) then v_new
      else m.status end,
    delivered_at = case when v_new in ('entregado', 'leido') then coalesce(m.delivered_at, p_at) else m.delivered_at end,
    read_at = case when v_new = 'leido' then coalesce(m.read_at, p_at) else m.read_at end,
    error_code = case when v_new = 'fallido' then p_error_code else m.error_code end,
    error_detail = case when v_new = 'fallido' then left(p_error_detail, 500) else m.error_detail end
  where m.wa_message_id = p_wa_id;
  return found;
end;
$$;

-- Mensaje entrante: se asocia a la boda a la que más recientemente le escribimos a ese número.
-- Palabras de baja (BAJA, STOP…) marcan opted_out_at: no se le envían más recordatorios.
create or replace function public.record_inbound_message(
  p_phone text, p_wa_id text, p_body text, p_at timestamptz, p_payload jsonb default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_group uuid;
  v_wedding uuid;
  v_opt_out boolean := lower(trim(coalesce(p_body, ''))) ~ '^(baja|stop|no mas|no más|cancelar|darme de baja)$';
  v_inserted int;
begin
  perform set_config('app.actor_type', 'webhook', true);
  select m.group_id, m.wedding_id into v_group, v_wedding
  from public.messages m
  where m.phone_e164 = p_phone and m.direction = 'saliente'
  order by m.created_at desc limit 1;

  if v_wedding is null then
    select g.id, g.wedding_id into v_group, v_wedding
    from public.guest_groups g join public.weddings w on w.id = g.wedding_id
    where g.phone_e164 = p_phone order by w.event_at desc limit 1;
  end if;
  if v_wedding is null then
    return jsonb_build_object('matched', false);
  end if;

  insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, payload, created_at)
  values (v_wedding, v_group, 'entrante', 'whatsapp_api', 'recibido', p_phone, p_wa_id, left(p_body, 4000), p_payload, p_at)
  on conflict (wa_message_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('matched', true, 'duplicate', true);
  end if;

  insert into public.inbox_threads (wedding_id, group_id, phone_e164, last_message_at, unread_count, is_closed)
  values (v_wedding, v_group, p_phone, p_at, 1, false)
  on conflict (wedding_id, phone_e164) do update
    set last_message_at = greatest(public.inbox_threads.last_message_at, excluded.last_message_at),
        unread_count = public.inbox_threads.unread_count + 1,
        group_id = coalesce(public.inbox_threads.group_id, excluded.group_id),
        is_closed = false;

  if v_opt_out and v_group is not null then
    update public.guest_groups set opted_out_at = coalesce(opted_out_at, p_at) where id = v_group;
  end if;

  return jsonb_build_object('matched', true, 'wedding_id', v_wedding, 'group_id', v_group, 'opted_out', v_opt_out);
end;
$$;

-- Ninguna de estas funciones se expone por la API.
revoke execute on function public.claim_due_messages(timestamptz, int) from public, anon, authenticated;
revoke execute on function public.complete_message(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.plan_reminder_jobs(timestamptz) from public, anon, authenticated;
revoke execute on function public.claim_due_reminders(timestamptz, int) from public, anon, authenticated;
revoke execute on function public.complete_reminder(uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.record_message_status(text, text, timestamptz, text, text) from public, anon, authenticated;
revoke execute on function public.record_inbound_message(text, text, text, timestamptz, jsonb) from public, anon, authenticated;

-- Realtime: la bandeja escucha conversaciones nuevas.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'inbox_threads') then
    alter publication supabase_realtime add table public.inbox_threads;
  end if;
end;
$$;

-- La "versión" de datos (refresco del panel en modo local) también cambia con mensajes y conversaciones.
create or replace function public.wedding_data_version(p_wedding_id uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select concat_ws(':',
    (select max(updated_at)::text from public.rsvps where wedding_id = p_wedding_id),
    (select count(*)::text from public.invitation_views where wedding_id = p_wedding_id),
    (select max(updated_at)::text from public.guest_groups where wedding_id = p_wedding_id),
    (select count(*)::text from public.guest_groups where wedding_id = p_wedding_id),
    (select max(updated_at)::text from public.change_requests where wedding_id = p_wedding_id),
    (select count(*)::text from public.change_requests where wedding_id = p_wedding_id),
    (select status::text from public.weddings where id = p_wedding_id),
    (select max(updated_at)::text from public.messages where wedding_id = p_wedding_id),
    (select count(*)::text from public.messages where wedding_id = p_wedding_id),
    (select max(updated_at)::text from public.reminder_jobs where wedding_id = p_wedding_id)
  );
$$;
