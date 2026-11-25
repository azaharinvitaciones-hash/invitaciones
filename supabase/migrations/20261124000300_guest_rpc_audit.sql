-- =============================================================================
-- 0300 · Puertas del invitado (RPC), límites de intentos, auditoría, Realtime, Storage
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Limitación de intentos (ventana fija). Devuelve true si se permite.
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.rate_limits as rl (key, window_start, count)
  values (p_key, v_start, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning rl.count into v_count;
  return v_count <= p_max;
end;
$$;
revoke execute on function public.check_rate_limit(text, int, int) from public, anon, authenticated;

create or replace function public.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- ¿La invitación está cerrada? (archivada, vencida o demo caducada)
-- ---------------------------------------------------------------------------
create or replace function public.wedding_is_closed(w public.weddings)
returns boolean
language sql
stable
set search_path = ''
as $$
  select w.status = 'archivada'
    or w.closed_at is not null
    or (w.online_until is not null and now() > w.online_until)
    or (w.is_demo and w.demo_expires_at is not null and now() > w.demo_expires_at);
$$;

-- ---------------------------------------------------------------------------
-- get_invitation(token): todo lo que el invitado puede ver, y nada más.
-- No registra la apertura (WhatsApp hace GET para la vista previa del enlace).
-- ---------------------------------------------------------------------------
create or replace function public.get_invitation(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.guest_groups;
  w public.weddings;
  r public.rsvps;
  v_template_code text;
  v_closed boolean;
  v_deadline timestamptz;
  v_can_edit boolean;
  v_privacy text;
begin
  if p_token is null or length(p_token) not between 20 and 64 then
    return null;
  end if;

  select * into g from public.guest_groups where token = p_token;
  if not found then
    return null;
  end if;

  select * into w from public.weddings where id = g.wedding_id;
  v_closed := public.wedding_is_closed(w);

  if v_closed then
    return jsonb_build_object(
      'closed', true,
      'wedding', jsonb_build_object(
        'display_title', w.display_title,
        'partner_1_name', w.partner_1_name,
        'partner_2_name', w.partner_2_name,
        'event_type', w.event_type,
        'is_demo', w.is_demo
      )
    );
  end if;

  select * into r from public.rsvps where group_id = g.id;
  select t.code into v_template_code from public.templates t where t.id = w.template_id;
  select c.privacy_notice_md into v_privacy from public.country_settings c where c.country_code = w.country_code;

  v_deadline := coalesce(w.rsvp_deadline, w.event_at);
  v_can_edit := now() <= v_deadline;

  return jsonb_build_object(
    'closed', false,
    'wedding', jsonb_build_object(
      'id', w.id,
      'slug', w.slug,
      'event_type', w.event_type,
      'is_demo', w.is_demo,
      'demo_expires_at', w.demo_expires_at,
      'display_title', w.display_title,
      'partner_1_name', w.partner_1_name,
      'partner_2_name', w.partner_2_name,
      'event_at', w.event_at,
      'timezone', w.timezone,
      'country_code', w.country_code,
      'languages', to_jsonb(w.languages),
      'default_language', w.default_language,
      'template_code', v_template_code,
      'palette_key', w.palette_key,
      'font_key', w.font_key,
      'content', w.content,
      'rsvp_deadline', v_deadline,
      'couple_contact_phone', case when v_can_edit then null else w.couple_contact_phone end,
      'privacy_notice_md', v_privacy,
      'features', jsonb_build_object(
        'named_passes', public.feature_enabled(w.features -> 'named_passes'),
        'menu_allergies', public.feature_enabled(w.features -> 'menu_allergies'),
        'gallery', public.feature_enabled(w.features -> 'gallery'),
        'itinerary', public.feature_enabled(w.features -> 'itinerary'),
        'photo_album', public.feature_enabled(w.features -> 'photo_album'),
        'second_language', public.feature_enabled(w.features -> 'second_language')
      ),
      'venues', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', v.kind, 'name', v.name, 'address', v.address, 'lat', v.lat, 'lng', v.lng,
          'maps_url', v.maps_url, 'waze_url', v.waze_url, 'starts_at', v.starts_at, 'notes', v.notes
        ) order by v.sort, v.starts_at)
        from public.venues v where v.wedding_id = w.id
      ), '[]'::jsonb),
      'gallery', case when public.feature_enabled(w.features -> 'gallery') then coalesce((
        select jsonb_agg(jsonb_build_object('path', p.storage_path, 'width', p.width, 'height', p.height) order by p.sort)
        from public.photos p where p.wedding_id = w.id and p.kind = 'galeria' and not p.is_hidden
      ), '[]'::jsonb) else '[]'::jsonb end
    ),
    'group', jsonb_build_object(
      'display_name', g.display_name,
      'seats_allocated', g.seats_allocated,
      'language', coalesce(g.language, w.default_language),
      'table_name', (select t.name from public.seating_tables t where t.id = g.table_id),
      'guests', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', x.id, 'full_name', x.full_name, 'is_child', x.is_child, 'attending', x.attending,
          'menu_choice', x.menu_choice, 'allergies', x.allergies
        ) order by x.sort, x.created_at)
        from public.guests x where x.group_id = g.id
      ), '[]'::jsonb)
    ),
    'rsvp', jsonb_build_object(
      'status', r.status,
      'attending_count', r.attending_count,
      'message_to_couple', r.message_to_couple,
      'responded_at', r.responded_at,
      'can_edit', v_can_edit
    ),
    'pass_code', case
      when r.status = 'confirmado' and public.feature_enabled(w.features -> 'named_passes') then g.pass_code
      else null
    end
  );
end;
$$;
grant execute on function public.get_invitation(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- record_invitation_view(token): se llama desde el navegador al abrir el sobre.
-- Deduplica aperturas del mismo grupo en 30 minutos.
-- ---------------------------------------------------------------------------
create or replace function public.record_invitation_view(p_token text, p_device text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.guest_groups;
begin
  if p_token is null or length(p_token) not between 20 and 64 then
    return;
  end if;
  select * into g from public.guest_groups where token = p_token;
  if not found then
    return;
  end if;
  if exists (
    select 1 from public.invitation_views v
    where v.group_id = g.id and v.viewed_at > now() - interval '30 minutes'
  ) then
    return;
  end if;
  insert into public.invitation_views (group_id, wedding_id, device)
  values (g.id, g.wedding_id, left(p_device, 40));
  if g.first_opened_at is null then
    perform set_config('app.actor_type', 'guest', true);
    update public.guest_groups set first_opened_at = now() where id = g.id;
  end if;
end;
$$;
grant execute on function public.record_invitation_view(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- submit_rsvp(token, payload, ip_hash)
-- payload: {
--   "attending": true|false,
--   "people": [{ "id"?: uuid, "full_name": text, "is_child"?: bool,
--                "menu_choice"?: text, "allergies"?: text }],
--   "message"?: text
-- }
-- Garantías: cupos, fecha límite, features del paquete, límite de intentos,
-- historial. Todo en una transacción con el grupo bloqueado.
-- ---------------------------------------------------------------------------
create or replace function public.submit_rsvp(p_token text, p_payload jsonb, p_ip_hash text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.guest_groups;
  w public.weddings;
  v_attending boolean;
  v_people jsonb;
  v_count int;
  v_message text;
  v_menu boolean;
  v_person jsonb;
  v_ord int := 0;
  v_id uuid;
  v_name text;
  v_kept uuid[] := array[]::uuid[];
begin
  perform set_config('app.actor_type', 'guest', true);

  if p_token is null or length(p_token) not between 20 and 64 then
    raise exception 'INVALID_TOKEN' using errcode = 'P0001';
  end if;

  select * into g from public.guest_groups where token = p_token for update;
  if not found then
    raise exception 'INVALID_TOKEN' using errcode = 'P0001';
  end if;

  if not public.check_rate_limit('rsvp:' || g.id::text, 12, 3600) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  if p_ip_hash is not null and not public.check_rate_limit('rsvp-ip:' || left(p_ip_hash, 64), 60, 3600) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  select * into w from public.weddings where id = g.wedding_id;
  if public.wedding_is_closed(w) or now() > coalesce(w.rsvp_deadline, w.event_at) then
    raise exception 'RSVP_CLOSED' using errcode = 'P0001';
  end if;

  -- Validación del payload
  if p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or jsonb_typeof(p_payload -> 'attending') <> 'boolean' then
    raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
  end if;
  v_attending := (p_payload ->> 'attending')::boolean;
  v_people := coalesce(p_payload -> 'people', '[]'::jsonb);
  if jsonb_typeof(v_people) <> 'array' then
    raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
  end if;
  v_count := case when v_attending then jsonb_array_length(v_people) else 0 end;
  if v_attending and v_count < 1 then
    raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
  end if;
  if v_count > g.seats_allocated then
    raise exception 'SEATS_EXCEEDED' using errcode = 'P0001';
  end if;
  v_message := nullif(trim(p_payload ->> 'message'), '');
  if v_message is not null and length(v_message) > 1000 then
    raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
  end if;

  v_menu := public.feature_enabled(w.features -> 'menu_allergies');

  if v_attending then
    for v_person in select value from jsonb_array_elements(v_people) loop
      v_ord := v_ord + 1;
      if jsonb_typeof(v_person) <> 'object' then
        raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
      end if;
      v_name := trim(coalesce(v_person ->> 'full_name', ''));
      if length(v_name) not between 1 and 120 then
        raise exception 'INVALID_PAYLOAD' using errcode = 'P0001', hint = 'full_name';
      end if;
      if coalesce(length(v_person ->> 'menu_choice'), 0) > 60
         or coalesce(length(v_person ->> 'allergies'), 0) > 300 then
        raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
      end if;

      v_id := public.try_uuid(v_person ->> 'id');
      if v_id is not null and (v_id = any (v_kept) or not exists (
        select 1 from public.guests x where x.id = v_id and x.group_id = g.id
      )) then
        v_id := null;  -- id ajeno o repetido: se trata como persona nueva
      end if;

      if v_id is not null then
        update public.guests set
          full_name = v_name,
          is_child = coalesce((v_person ->> 'is_child')::boolean, is_child),
          attending = true,
          menu_choice = case when v_menu then nullif(trim(v_person ->> 'menu_choice'), '') else null end,
          allergies = case when v_menu then nullif(trim(v_person ->> 'allergies'), '') else null end,
          sort = v_ord
        where id = v_id;
      else
        insert into public.guests (group_id, wedding_id, full_name, is_child, is_primary, attending,
                                   menu_choice, allergies, source, sort)
        values (
          g.id, g.wedding_id, v_name, coalesce((v_person ->> 'is_child')::boolean, false), v_ord = 1, true,
          case when v_menu then nullif(trim(v_person ->> 'menu_choice'), '') else null end,
          case when v_menu then nullif(trim(v_person ->> 'allergies'), '') else null end,
          'rsvp', v_ord
        )
        returning id into v_id;
      end if;
      v_kept := v_kept || v_id;
    end loop;
  end if;

  -- Personas que ya no van: las creadas por RSVP se borran; las cargadas por nosotros se marcan "no va".
  delete from public.guests where group_id = g.id and source = 'rsvp' and not (id = any (v_kept));
  update public.guests set attending = false
  where group_id = g.id and not (id = any (v_kept)) and attending is distinct from false;

  update public.rsvps set
    status = case when v_attending then 'confirmado'::public.rsvp_status else 'rechazado'::public.rsvp_status end,
    attending_count = v_count,
    message_to_couple = v_message,
    responded_at = now(),
    response_count = response_count + 1
  where group_id = g.id;

  insert into public.rsvp_history (group_id, wedding_id, snapshot, actor_type, ip_hash)
  values (
    g.id, g.wedding_id,
    jsonb_build_object('attending', v_attending, 'attending_count', v_count, 'message', v_message,
                       'people', (select coalesce(jsonb_agg(jsonb_build_object(
                         'id', x.id, 'full_name', x.full_name, 'is_child', x.is_child,
                         'menu_choice', x.menu_choice, 'allergies', x.allergies) order by x.sort), '[]'::jsonb)
                         from public.guests x where x.group_id = g.id and x.attending)),
    'guest', left(p_ip_hash, 64)
  );

  return public.get_invitation(p_token);
end;
$$;
grant execute on function public.submit_rsvp(text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Auditoría genérica. Actor: usuario autenticado, o app.actor_type (guest/system/webhook).
-- En updates guarda solo las columnas cambiadas. Redacta secretos.
-- ---------------------------------------------------------------------------
create or replace function public.redact_audit(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when p is null then null else
    (select coalesce(jsonb_object_agg(
      e.key,
      case when e.key in ('token', 'pass_code', 'checkin_pin_hash') then to_jsonb('[redactado]'::text) else e.value end
    ), '{}'::jsonb) from jsonb_each(p) e)
  end;
$$;

create or replace function public.tg_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_type text;
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb;
  v_before jsonb := v_old;
  v_after jsonb := v_new;
begin
  v_actor_type := coalesce(
    nullif(current_setting('app.actor_type', true), ''),
    case when v_uid is not null then 'user' else 'system' end
  );

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, n.value) into v_after
    from jsonb_each(v_new) n
    where n.key <> 'updated_at' and n.value is distinct from (v_old -> n.key);
    if v_after is null then
      return null;   -- nada relevante cambió
    end if;
    select jsonb_object_agg(o.key, o.value) into v_before
    from jsonb_each(v_old) o
    where v_after ? o.key;
  end if;

  v_row := coalesce(v_new, v_old);
  insert into public.audit_log (wedding_id, actor_type, actor_id, action, entity, entity_id, before, after)
  values (
    case when tg_table_name = 'weddings' then (v_row ->> 'id')::uuid else public.try_uuid(v_row ->> 'wedding_id') end,
    v_actor_type,
    case when v_actor_type = 'user' then v_uid end,
    lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'group_id', v_row ->> 'wedding_id'),
    public.redact_audit(v_before),
    public.redact_audit(v_after)
  );
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'weddings', 'wedding_secrets', 'wedding_members', 'wedding_addons', 'wedding_payments',
    'guest_groups', 'guests', 'rsvps', 'seating_tables', 'change_requests', 'reminder_rules',
    'send_batches', 'design_approvals', 'profiles'
  ] loop
    execute format(
      'create trigger audit after insert or update or delete on public.%I
       for each row execute function public.tg_audit()',
      t
    );
  end loop;
end;
$$;

-- Mensajes: solo se audita la creación (los cambios de estado del webhook son demasiados).
create trigger audit after insert on public.messages
for each row execute function public.tg_audit();

-- ---------------------------------------------------------------------------
-- Realtime: el panel escucha estos cambios (RLS aplica a las suscripciones).
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['rsvps', 'guest_groups', 'guests', 'invitation_views', 'checkins', 'messages', 'change_requests'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage
--   wedding-media: público (fotos de la pareja, música). Ruta: <wedding_id>/...
--   guest-album:   privado (fotos de invitados). Ruta: <wedding_id>/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('wedding-media', 'wedding-media', true, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg']),
  ('guest-album', 'guest-album', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "wedding-media staff escribe" on storage.objects for insert to authenticated
  with check (bucket_id = 'wedding-media' and public.is_staff_of(public.try_uuid((storage.foldername(name))[1])));
create policy "wedding-media staff actualiza" on storage.objects for update to authenticated
  using (bucket_id = 'wedding-media' and public.is_staff_of(public.try_uuid((storage.foldername(name))[1])));
create policy "wedding-media staff borra" on storage.objects for delete to authenticated
  using (bucket_id = 'wedding-media' and public.is_staff_of(public.try_uuid((storage.foldername(name))[1])));

create policy "guest-album boda lee" on storage.objects for select to authenticated
  using (bucket_id = 'guest-album' and public.can_read_wedding(public.try_uuid((storage.foldername(name))[1])));
create policy "guest-album staff borra" on storage.objects for delete to authenticated
  using (bucket_id = 'guest-album' and public.is_staff_of(public.try_uuid((storage.foldername(name))[1])));
-- Las subidas de invitados al álbum pasan por el servidor (service role) tras validar el token.
