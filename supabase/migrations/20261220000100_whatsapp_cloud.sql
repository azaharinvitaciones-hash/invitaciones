-- =============================================================================
-- 20261220 · WhatsApp Cloud API: consentimiento, bajas por número, plantilla con botón,
-- protección contra duplicados, límite diario y estados desordenados.
-- No borra tablas ni filas. Reemplaza funciones de la migración 0900.
-- Aplicar ANTES de desplegar el código nuevo.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Columnas y tablas
-- ---------------------------------------------------------------------------
alter table public.guest_groups add column wa_consent_at timestamptz;
alter table public.guest_groups add column wa_consent_by uuid references public.profiles (id) on delete set null;
alter table public.guest_groups add column wa_consent_source text check (wa_consent_source is null or length(wa_consent_source) <= 40);
comment on column public.guest_groups.wa_consent_at is 'Cuándo registró el equipo que el invitado aceptó recibir mensajes. Sin fecha no se envía por la API.';

alter table public.messages add column simulated boolean not null default false;
alter table public.messages add column dedupe_key text;
alter table public.messages add column last_attempt_at timestamptz;
comment on column public.messages.dedupe_key is 'Ocupada mientras el mensaje está vigente; se libera al fallar. Impide enviar dos veces la misma invitación.';
create unique index messages_dedupe_idx on public.messages (dedupe_key) where dedupe_key is not null;
create index messages_attempt_idx on public.messages (last_attempt_at) where last_attempt_at is not null;

alter table public.send_batches add column request_id uuid;
create unique index send_batches_request_idx on public.send_batches (request_id) where request_id is not null;

alter table public.wa_templates add column button_variable text;
alter table public.wa_templates add column approved_at timestamptz;
comment on column public.wa_templates.button_variable is 'Variable del botón URL dinámico (índice 0). null = sin botón.';
comment on column public.wa_templates.approved_at is 'Cuándo se marcó como aprobada por Meta. Sin fecha no se usa en envíos reales.';

-- Bajas por NÚMERO: valen para todas las bodas (todas escriben desde el mismo WhatsApp).
create table public.wa_opt_outs (
  phone_e164 text primary key,
  opted_out_at timestamptz not null default now()
);
-- Estados tal como llegan de Meta. La clave primaria descarta los repetidos.
create table public.wa_status_events (
  wa_message_id text not null,
  status text not null,
  occurred_at timestamptz not null,
  error_code text,
  error_detail text,
  received_at timestamptz not null default now(),
  primary key (wa_message_id, status)
);
create index wa_status_events_received_idx on public.wa_status_events (received_at);
-- Solo el servidor las usa: RLS sin políticas y sin permisos para la API.
alter table public.wa_opt_outs enable row level security;
alter table public.wa_status_events enable row level security;
revoke all on public.wa_opt_outs, public.wa_status_events from public, anon, authenticated;

-- Plantilla con el texto enviado a Meta (el enlace va en el botón, no en el cuerpo).
insert into public.wa_templates (name, language, purpose, body_preview, variables, button_variable)
values ('invitacion_boda', 'es', 'invitacion',
  'Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda el {{3}}. En tu invitación encontrarás todos los detalles y podrás confirmar tu asistencia.',
  '["nombre_grupo", "pareja", "fecha_boda"]', 'ruta_invitacion')
on conflict (name, language) do update
  set body_preview = excluded.body_preview, variables = excluded.variables, button_variable = excluded.button_variable;

-- ---------------------------------------------------------------------------
-- Teléfonos: Meta a veces identifica un número con otra escritura (México 521, Argentina 549,
-- Brasil con o sin el noveno dígito). Se comparan todas las formas equivalentes.
-- ---------------------------------------------------------------------------
create or replace function public.wa_phone_variants(p_phone text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_phone ~ '^\+521[0-9]{10}$' then array[p_phone, '+52' || substr(p_phone, 5)]
    when p_phone ~ '^\+52[0-9]{10}$' then array[p_phone, '+521' || substr(p_phone, 4)]
    when p_phone ~ '^\+549[0-9]{10}$' then array[p_phone, '+54' || substr(p_phone, 5)]
    when p_phone ~ '^\+54[0-9]{10}$' then array[p_phone, '+549' || substr(p_phone, 4)]
    when p_phone ~ '^\+55[0-9]{2}9[0-9]{8}$' then array[p_phone, substr(p_phone, 1, 5) || substr(p_phone, 7)]
    when p_phone ~ '^\+55[0-9]{10}$' then array[p_phone, substr(p_phone, 1, 5) || '9' || substr(p_phone, 6)]
    else array[p_phone] end;
$$;

create or replace function public.wa_opted_out_at(p_phone text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select min(o.opted_out_at) from public.wa_opt_outs o where o.phone_e164 = any (public.wa_phone_variants(p_phone));
$$;

-- Bajas que ya existían por grupo → por número, en todas las bodas.
insert into public.wa_opt_outs (phone_e164, opted_out_at)
select phone_e164, min(opted_out_at) from public.guest_groups
where opted_out_at is not null and phone_e164 is not null group by phone_e164
on conflict (phone_e164) do nothing;
update public.guest_groups g set opted_out_at = public.wa_opted_out_at(g.phone_e164)
where g.opted_out_at is null and g.phone_e164 is not null and public.wa_opted_out_at(g.phone_e164) is not null;

-- Consentimiento y bajas siguen al número, no al grupo. Solo el equipo registra el consentimiento.
create or replace function public.tg_guest_groups_wa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.phone_e164 is null or (auth.uid() is not null and not public.is_staff_of(new.wedding_id)) then
      new.wa_consent_at := null;
    end if;
    if new.phone_e164 is not null then
      new.opted_out_at := coalesce(new.opted_out_at, public.wa_opted_out_at(new.phone_e164));
    end if;
  else
    if auth.uid() is not null and not public.is_staff_of(new.wedding_id) then
      new.wa_consent_at := old.wa_consent_at;
      new.wa_consent_by := old.wa_consent_by;
      new.wa_consent_source := old.wa_consent_source;
      new.opted_out_at := old.opted_out_at;
    end if;
    if new.phone_e164 is distinct from old.phone_e164 then
      -- Número nuevo: hace falta un consentimiento nuevo.
      if new.phone_e164 is null or new.wa_consent_at is not distinct from old.wa_consent_at then
        new.wa_consent_at := null;
      end if;
      new.opted_out_at := public.wa_opted_out_at(new.phone_e164);
    end if;
  end if;
  if new.wa_consent_at is null then
    new.wa_consent_by := null;
    new.wa_consent_source := null;
  end if;
  return new;
end;
$$;
create trigger guest_groups_wa before insert or update on public.guest_groups
for each row execute function public.tg_guest_groups_wa();

-- ---------------------------------------------------------------------------
-- Mensajes: coherencia y clave contra duplicados
-- ---------------------------------------------------------------------------
create or replace function public.tg_messages_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.group_id is not null and not exists (
    select 1 from public.guest_groups g where g.id = new.group_id and g.wedding_id = new.wedding_id
  ) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  -- Se libera al fallar (permite reintentar) o al terminar una simulación (permite el envío real).
  -- SIN_CONFIRMAR la conserva: Meta pudo haberlo entregado.
  if (new.status = 'fallido' and new.error_code is distinct from 'SIN_CONFIRMAR')
     or (new.simulated and new.status <> 'en_cola') then
    new.dedupe_key := null;
  end if;
  return new;
end;
$$;
create trigger messages_guard before insert or update on public.messages
for each row execute function public.tg_messages_guard();

-- 'fallido' queda entre enviado y entregado: un 'enviado' tardío no lo pisa, una entrega sí.
create or replace function public.message_status_rank(s public.message_status)
returns int
language sql
immutable
set search_path = ''
as $$
  select case s when 'en_cola' then 0 when 'enviado' then 10 when 'fallido' then 15 when 'entregado' then 20
                when 'leido' then 30 when 'recibido' then 0 end;
$$;

-- La fecha de invitación refleja si hay una invitación vigente (real o a mano).
create or replace function public.wa_sync_invitation_sent(p_message public.messages)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_message.group_id is null or p_message.simulated or p_message.direction <> 'saliente' then
    return;
  end if;
  if not exists (select 1 from public.wa_templates t where t.id = p_message.template_id and t.purpose = 'invitacion') then
    return;
  end if;
  if p_message.status in ('enviado', 'entregado', 'leido') then
    update public.guest_groups set invitation_sent_at = coalesce(p_message.sent_at, now())
    where id = p_message.group_id and invitation_sent_at is null;
  elsif p_message.status = 'fallido' then
    update public.guest_groups g set invitation_sent_at = null
    where g.id = p_message.group_id and g.invitation_sent_at is not null and not exists (
      select 1 from public.messages m left join public.wa_templates t on t.id = m.template_id
      where m.group_id = g.id and m.direction = 'saliente' and not m.simulated
        and m.status in ('enviado', 'entregado', 'leido')
        and (m.channel = 'wa_me_manual' or t.purpose = 'invitacion')
    );
  end if;
end;
$$;

-- Aplica todos los estados guardados de un mensaje. Da igual el orden y cuántas veces se ejecute.
create or replace function public.apply_wa_status(p_wa_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.wa_status_events;
  v_new public.message_status;
  v_msg public.messages;
begin
  select * into v_msg from public.messages where wa_message_id = p_wa_id for update;
  if not found then
    return false;
  end if;
  for e in select * from public.wa_status_events where wa_message_id = p_wa_id loop
    v_new := case e.status when 'sent' then 'enviado' when 'delivered' then 'entregado'
                           when 'read' then 'leido' when 'failed' then 'fallido' end;
    update public.messages m set
      status = case when public.message_status_rank(v_new) > public.message_status_rank(m.status) then v_new else m.status end,
      delivered_at = case when v_new in ('entregado', 'leido') then least(m.delivered_at, e.occurred_at) else m.delivered_at end,
      read_at = case when v_new = 'leido' then least(m.read_at, e.occurred_at) else m.read_at end,
      error_code = case when v_new = 'fallido' and m.status not in ('entregado', 'leido') then e.error_code
                        when v_new in ('entregado', 'leido') then null else m.error_code end,
      error_detail = case when v_new = 'fallido' and m.status not in ('entregado', 'leido') then left(e.error_detail, 500)
                          when v_new in ('entregado', 'leido') then null else m.error_detail end
    where m.id = v_msg.id;
  end loop;
  select * into v_msg from public.messages where id = v_msg.id;
  perform public.wa_sync_invitation_sent(v_msg);
  return true;
end;
$$;

-- Si el estado llegó antes de que guardáramos el ID, se aplica en cuanto se guarda.
create or replace function public.tg_messages_apply_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.apply_wa_status(new.wa_message_id);
  return null;
end;
$$;
create trigger messages_apply_status_ins after insert on public.messages
for each row when (new.wa_message_id is not null and new.direction = 'saliente')
execute function public.tg_messages_apply_status();
create trigger messages_apply_status_upd after update of wa_message_id on public.messages
for each row when (new.wa_message_id is not null and new.wa_message_id is distinct from old.wa_message_id and new.direction = 'saliente')
execute function public.tg_messages_apply_status();

-- Envíos del modo simulado anterior: marcarlos y corregir la fecha de "invitación enviada" que dejaron.
update public.messages set simulated = true where wa_message_id like 'wamid.mock.%';
update public.guest_groups g set invitation_sent_at = null
where g.invitation_sent_at is not null
  and exists (select 1 from public.messages m where m.group_id = g.id and m.simulated and m.direction = 'saliente')
  and not exists (select 1 from public.messages m where m.group_id = g.id and not m.simulated
                  and m.direction = 'saliente' and m.status in ('enviado', 'entregado', 'leido'));

-- ---------------------------------------------------------------------------
-- Cola
-- ---------------------------------------------------------------------------
-- Mensajes de plantilla reales usados en las últimas 24 h (todas las bodas: es un solo número).
create or replace function public.wa_daily_used(p_now timestamptz default now())
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(*) from public.messages m
      where m.direction = 'saliente' and m.channel = 'whatsapp_api' and not m.simulated and m.template_id is not null
        and m.reminder_job_id is null and m.last_attempt_at > p_now - interval '24 hours'
        and (m.locked_at is not null or m.wa_message_id is not null or m.error_code = 'SIN_CONFIRMAR'))
    + (select count(*) from public.reminder_jobs j
      where j.locked_at > p_now - interval '24 hours'
        and (j.status in ('enviando', 'enviado') or j.last_error like 'SIN_CONFIRMAR%'))
  )::int;
$$;

drop function public.claim_due_messages(timestamptz, int);
-- Toma mensajes listos y los bloquea.
--  · p_real = false: solo simulados (los reales esperan en la cola: sirve de interruptor de emergencia).
--  · Revalida justo antes de enviar: baja, consentimiento y teléfono.
--  · Los reales respetan el límite diario y exigen plantilla aprobada.
create function public.claim_due_messages(
  p_now timestamptz, p_limit int default 100, p_real boolean default false, p_daily_limit int default null
)
returns setof public.messages
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_quota int := 0;
begin
  perform set_config('app.actor_type', 'system', true);
  -- Un solo proceso a la vez cuenta y reserva cupo.
  perform pg_advisory_xact_lock(hashtext('wa_claim'));

  delete from public.wa_status_events where received_at < p_now - interval '30 days';

  -- El proceso murió después de tomarlo: Meta pudo haberlo recibido. No se reenvía solo.
  update public.messages m set status = 'fallido', locked_at = null, error_code = 'SIN_CONFIRMAR',
    error_detail = 'No sabemos si WhatsApp recibió este mensaje. Revísalo antes de reenviarlo.'
  where m.status = 'en_cola' and not m.simulated and m.locked_at < p_now - interval '5 minutes';

  update public.messages m set status = 'fallido', error_code = x.code, error_detail = x.detail
  from (
    select q.id,
      case when g.id is null or g.phone_e164 is distinct from q.phone_e164 then 'TELEFONO'
           when g.opted_out_at is not null or public.wa_opted_out_at(q.phone_e164) is not null then 'BAJA'
           when g.wa_consent_at is null then 'SIN_CONSENTIMIENTO' end as code,
      case when g.id is null or g.phone_e164 is distinct from q.phone_e164 then 'El teléfono del invitado cambió después de programar el envío.'
           when g.opted_out_at is not null or public.wa_opted_out_at(q.phone_e164) is not null then 'El invitado pidió no recibir más mensajes.'
           when g.wa_consent_at is null then 'Falta registrar que el invitado aceptó recibir mensajes.' end as detail
    from public.messages q left join public.guest_groups g on g.id = q.group_id
    where q.status = 'en_cola' and q.direction = 'saliente' and q.channel = 'whatsapp_api' and q.locked_at is null
      and coalesce(q.scheduled_for, q.created_at) <= p_now
  ) x
  where m.id = x.id and x.code is not null;

  if p_real then
    v_quota := case when p_daily_limit is null then p_limit else greatest(p_daily_limit - public.wa_daily_used(p_now), 0) end;
  end if;

  return query
  with sim as materialized (
    select x.id from public.messages x
    where x.simulated and x.status = 'en_cola' and x.direction = 'saliente' and x.channel = 'whatsapp_api'
      and coalesce(x.scheduled_for, x.created_at) <= p_now
      and (x.locked_at is null or x.locked_at < p_now - interval '5 minutes')
    order by coalesce(x.scheduled_for, x.created_at) limit p_limit
    for update skip locked
  ), rea as materialized (
    select x.id from public.messages x
    join public.wa_templates t on t.id = x.template_id
    where p_real and not x.simulated and x.status = 'en_cola' and x.direction = 'saliente' and x.channel = 'whatsapp_api'
      and coalesce(x.scheduled_for, x.created_at) <= p_now
      and x.locked_at is null and t.approved_at is not null and t.is_active
    order by coalesce(x.scheduled_for, x.created_at) limit least(p_limit, v_quota)
    for update of x skip locked
  )
  update public.messages m set locked_at = p_now, last_attempt_at = p_now, attempts = m.attempts + 1
  where m.id in (select id from sim union all select id from rea)
  returning m.*;
end;
$$;

drop function public.complete_message(uuid, text, text, timestamptz);
create function public.complete_message(
  p_id uuid, p_wa_id text, p_error text default null, p_now timestamptz default now(),
  p_error_code text default null, p_retryable boolean default false, p_uncertain boolean default false
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_msg public.messages;
begin
  perform set_config('app.actor_type', 'system', true);
  if p_error is null then
    -- Un estado del webhook pudo adelantarse: no se retrocede.
    update public.messages set
      status = case when public.message_status_rank(status) > public.message_status_rank('enviado') and error_code is distinct from 'SIN_CONFIRMAR'
                    then status else 'enviado'::public.message_status end,
      error_code = case when status = 'fallido' and error_code is distinct from 'SIN_CONFIRMAR' then error_code end,
      error_detail = case when status = 'fallido' and error_code is distinct from 'SIN_CONFIRMAR' then error_detail end,
      wa_message_id = p_wa_id, sent_at = coalesce(sent_at, p_now), locked_at = null
    where id = p_id;
    select * into v_msg from public.messages where id = p_id;
    perform public.wa_sync_invitation_sent(v_msg);
  else
    -- Solo lo temporal vuelve a la cola, con espera creciente (2, 4, 8, 16 min; máximo 5 intentos).
    update public.messages set
      status = case when p_retryable and not p_uncertain and attempts < 5 then 'en_cola'::public.message_status else 'fallido'::public.message_status end,
      error_code = case when p_uncertain then 'SIN_CONFIRMAR' else p_error_code end,
      error_detail = left(p_error, 500), locked_at = null,
      scheduled_for = case when p_retryable and not p_uncertain and attempts < 5
                           then p_now + make_interval(mins => power(2, attempts)::int) else scheduled_for end
    where id = p_id and status = 'en_cola'; -- si el webhook ya confirmó el envío, manda el webhook
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Webhook
-- ---------------------------------------------------------------------------
drop function public.record_message_status(text, text, timestamptz, text, text);
-- p_ref: nuestro ID (biz_opaque_callback_data). Recupera los envíos que quedaron sin confirmar.
create function public.record_message_status(
  p_wa_id text, p_status text, p_at timestamptz, p_error_code text default null, p_error_detail text default null, p_ref text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform set_config('app.actor_type', 'webhook', true);
  if p_status not in ('sent', 'delivered', 'read', 'failed') then
    return false;
  end if;
  insert into public.wa_status_events (wa_message_id, status, occurred_at, error_code, error_detail)
  values (p_wa_id, p_status, p_at, p_error_code, left(p_error_detail, 500))
  on conflict (wa_message_id, status) do nothing;
  if public.try_uuid(p_ref) is not null then
    update public.messages set
      wa_message_id = p_wa_id, sent_at = coalesce(sent_at, p_at), locked_at = null,
      status = 'enviado', error_code = null, error_detail = null
    where id = public.try_uuid(p_ref) and wa_message_id is null and direction = 'saliente' and not simulated
      and (status = 'en_cola' or error_code = 'SIN_CONFIRMAR')
      and not exists (select 1 from public.messages z where z.wa_message_id = p_wa_id);
  end if;
  return public.apply_wa_status(p_wa_id);
end;
$$;

-- La baja vale aunque el número no esté en ninguna boda, y bloquea todas.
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
  v_phone text;
  v_variants text[] := public.wa_phone_variants(p_phone);
  -- Se ignoran mayúsculas, espacios y signos: "BAJA", "baja.", " Baja! "
  v_word text := btrim(regexp_replace(lower(coalesce(p_body, '')), '[[:space:][:punct:]¡¿“”«»]+', ' ', 'g'));
  v_opt_out boolean;
  v_first boolean := false;
  v_inserted int;
begin
  perform set_config('app.actor_type', 'webhook', true);
  v_opt_out := v_word in ('baja', 'stop', 'no mas', 'no más', 'cancelar', 'darme de baja');

  if v_opt_out then
    v_first := public.wa_opted_out_at(p_phone) is null;
    insert into public.wa_opt_outs (phone_e164, opted_out_at) values (p_phone, p_at) on conflict do nothing;
    update public.guest_groups set opted_out_at = p_at where phone_e164 = any (v_variants) and opted_out_at is null;
    update public.messages set status = 'fallido', error_code = 'BAJA', error_detail = 'El invitado pidió no recibir más mensajes.'
    where phone_e164 = any (v_variants) and status = 'en_cola' and direction = 'saliente' and locked_at is null;
  end if;

  select m.group_id, m.wedding_id, m.phone_e164 into v_group, v_wedding, v_phone
  from public.messages m
  where m.phone_e164 = any (v_variants) and m.direction = 'saliente'
  order by m.simulated, m.created_at desc limit 1;

  if v_wedding is null then
    select g.id, g.wedding_id, g.phone_e164 into v_group, v_wedding, v_phone
    from public.guest_groups g join public.weddings w on w.id = g.wedding_id
    where g.phone_e164 = any (v_variants) order by w.event_at desc limit 1;
  end if;
  if v_wedding is null then
    return jsonb_build_object('matched', false, 'opted_out', v_opt_out);
  end if;

  insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, payload, created_at)
  values (v_wedding, v_group, 'entrante', 'whatsapp_api', 'recibido', v_phone, p_wa_id, left(p_body, 4000), p_payload, p_at)
  on conflict (wa_message_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('matched', true, 'duplicate', true);
  end if;

  insert into public.inbox_threads (wedding_id, group_id, phone_e164, last_message_at, unread_count, is_closed)
  values (v_wedding, v_group, v_phone, p_at, 1, false)
  on conflict (wedding_id, phone_e164) do update
    set last_message_at = greatest(public.inbox_threads.last_message_at, excluded.last_message_at),
        unread_count = public.inbox_threads.unread_count + 1,
        group_id = coalesce(public.inbox_threads.group_id, excluded.group_id),
        is_closed = false;

  return jsonb_build_object('matched', true, 'wedding_id', v_wedding, 'group_id', v_group, 'opted_out', v_opt_out, 'first_opt_out', v_first);
end;
$$;

-- ---------------------------------------------------------------------------
-- Recordatorios: apagados hasta que haya una plantilla marcada como aprobada
-- ---------------------------------------------------------------------------
create or replace function public.wa_reminder_template(p_template uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id from public.wa_templates t
  where t.purpose = 'recordatorio' and t.is_active and t.approved_at is not null and (p_template is null or t.id = p_template)
  order by t.language = 'es' desc, t.name limit 1;
$$;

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
    and public.wa_reminder_template(rr.template_id) is not null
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
    and g.wa_consent_at is not null
    and g.invitation_sent_at is not null
  on conflict (rule_id, group_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

drop function public.claim_due_reminders(timestamptz, int);
create function public.claim_due_reminders(p_now timestamptz, p_limit int default 100, p_daily_limit int default null)
returns table (
  job_id uuid, group_id uuid, wedding_id uuid, template_id uuid, phone_e164 text, token text,
  display_name text, couple_title text, rsvp_deadline timestamptz, timezone text, language text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_quota int;
begin
  perform set_config('app.actor_type', 'system', true);
  perform pg_advisory_xact_lock(hashtext('wa_claim'));

  update public.reminder_jobs j set status = 'fallido', last_error = 'SIN_CONFIRMAR: no sabemos si WhatsApp lo recibió.'
  where j.status = 'enviando' and j.locked_at < p_now - interval '5 minutes';

  update public.reminder_jobs j set status = 'omitido', last_error = 'ya_no_aplica'
  from public.guest_groups g, public.rsvps r, public.weddings w
  where j.status = 'programado' and j.run_after <= p_now
    and g.id = j.group_id and r.group_id = j.group_id and w.id = j.wedding_id
    and (r.status <> 'pendiente' or g.opted_out_at is not null or g.phone_e164 is null or g.wa_consent_at is null
         or public.wa_opted_out_at(g.phone_e164) is not null
         or public.wedding_is_closed(w) or p_now >= w.rsvp_deadline
         or not public.feature_enabled(w.features -> 'wa_reminders'));

  v_quota := case when p_daily_limit is null then p_limit else least(p_limit, greatest(p_daily_limit - public.wa_daily_used(p_now), 0)) end;

  return query
  with due as (
    select j.id
    from public.reminder_jobs j
    join public.guest_groups g on g.id = j.group_id
    join public.weddings w on w.id = j.wedding_id
    join public.reminder_rules rr on rr.id = j.rule_id
    where j.status = 'programado' and j.run_after <= p_now
      and rr.is_active and public.wa_reminder_template(rr.template_id) is not null
      and j.attempts < rr.max_attempts
      and public.within_reminder_window(p_now, coalesce(g.timezone, w.timezone), w.reminder_window)
    order by j.run_after
    limit v_quota
    for update of j skip locked
  ), claimed as (
    update public.reminder_jobs j set status = 'enviando', locked_at = p_now, attempts = j.attempts + 1
    from due where j.id = due.id
    returning j.*
  )
  select c.id, g.id, w.id, public.wa_reminder_template(rr.template_id), g.phone_e164, g.token, g.display_name,
         coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')),
         w.rsvp_deadline, w.timezone, coalesce(g.language, w.default_language)
  from claimed c
  join public.guest_groups g on g.id = c.group_id
  join public.weddings w on w.id = c.wedding_id
  join public.reminder_rules rr on rr.id = c.rule_id;
end;
$$;

drop function public.complete_reminder(uuid, text, text, text, timestamptz);
create function public.complete_reminder(
  p_job_id uuid, p_wa_id text, p_body text, p_error text default null, p_now timestamptz default now(),
  p_retryable boolean default true, p_uncertain boolean default false
)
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
                                 template_id, reminder_job_id, body, sent_at, last_attempt_at)
    select j.wedding_id, j.group_id, 'saliente', 'whatsapp_api', 'enviado', g.phone_e164, p_wa_id,
           public.wa_reminder_template((select template_id from public.reminder_rules where id = j.rule_id)), j.id, p_body, p_now, p_now
    from public.guest_groups g where g.id = j.group_id
    returning id into v_msg;
    -- locked_at se conserva: es la hora del envío para el límite de 24 h.
    update public.reminder_jobs set status = 'enviado', message_id = v_msg, locked_at = p_now, last_error = null where id = p_job_id;
  else
    update public.reminder_jobs
      set status = case when p_uncertain or not p_retryable or j.attempts >= v_max
                        then 'fallido'::public.job_status else 'programado'::public.job_status end,
          last_error = left(case when p_uncertain then 'SIN_CONFIRMAR: ' else '' end || p_error, 500),
          locked_at = case when p_uncertain then p_now end,
          run_after = p_now + interval '30 minutes'
      where id = p_job_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Nada de esto se expone por la API de Supabase
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'wa_opted_out_at(text)', 'tg_guest_groups_wa()', 'tg_messages_guard()', 'tg_messages_apply_status()',
    'wa_sync_invitation_sent(public.messages)', 'apply_wa_status(text)', 'wa_daily_used(timestamptz)',
    'claim_due_messages(timestamptz, int, boolean, int)',
    'complete_message(uuid, text, text, timestamptz, text, boolean, boolean)',
    'record_message_status(text, text, timestamptz, text, text, text)',
    'record_inbound_message(text, text, text, timestamptz, jsonb)',
    'wa_reminder_template(uuid)', 'plan_reminder_jobs(timestamptz)', 'claim_due_reminders(timestamptz, int, int)',
    'complete_reminder(uuid, text, text, text, timestamptz, boolean, boolean)'
  ] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end;
$$;
