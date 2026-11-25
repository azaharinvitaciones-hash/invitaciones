-- =============================================================================
-- 1000 · Extras (fase 6): check-in, álbum de invitados, anonimización, métricas
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Check-in el día del evento (personal del salón, sin cuenta, con PIN)
-- ---------------------------------------------------------------------------

-- Fija el PIN de check-in (4–8 dígitos). Solo staff de la boda.
create or replace function public.set_checkin_pin(p_wedding_id uuid, p_pin text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_of(p_wedding_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_pin !~ '^\d{4,8}$' then
    raise exception 'INVALID_PIN' using errcode = 'P0001';
  end if;
  insert into public.wedding_secrets (wedding_id, checkin_pin_hash)
  values (p_wedding_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (wedding_id) do update set checkin_pin_hash = excluded.checkin_pin_hash;
end;
$$;
revoke execute on function public.set_checkin_pin(uuid, text) from public, anon;
grant execute on function public.set_checkin_pin(uuid, text) to authenticated;

-- Verifica código + PIN con límite de intentos. Devuelve el id de la boda o null.
create or replace function public.checkin_verify_pin(p_code text, p_pin text, p_ip_hash text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wedding uuid;
  v_hash text;
begin
  if not public.check_rate_limit('checkin:' || left(coalesce(p_code, ''), 20), 10, 600)
     or (p_ip_hash is not null and not public.check_rate_limit('checkin-ip:' || left(p_ip_hash, 64), 20, 600)) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  select w.id, s.checkin_pin_hash into v_wedding, v_hash
  from public.weddings w join public.wedding_secrets s on s.wedding_id = w.id
  where w.checkin_code = p_code and public.feature_enabled(w.features -> 'qr_checkin');
  if v_wedding is null or v_hash is null or extensions.crypt(coalesce(p_pin, ''), v_hash) <> v_hash then
    return null;
  end if;
  return v_wedding;
end;
$$;

-- Busca un pase por el código del QR ("INV1:<pass_code>" o el código solo).
create or replace function public.checkin_lookup(p_wedding_id uuid, p_pass text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'group_id', g.id, 'display_name', g.display_name, 'seats', g.seats_allocated,
    'status', r.status, 'attending', r.attending_count,
    'table', (select t.name from public.seating_tables t where t.id = g.table_id),
    'arrived', coalesce((select sum(c.people_count) from public.checkins c where c.group_id = g.id), 0),
    'people', coalesce((select jsonb_agg(x.full_name order by x.sort) from public.guests x where x.group_id = g.id and x.attending), '[]'::jsonb)
  )
  from public.guest_groups g join public.rsvps r on r.group_id = g.id
  where g.wedding_id = p_wedding_id and g.pass_code = regexp_replace(coalesce(p_pass, ''), '^INV1:', '');
$$;

-- Búsqueda manual por nombre (invitado sin celular, QR dañado…).
create or replace function public.checkin_search(p_wedding_id uuid, p_q text)
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'group_id', g.id, 'display_name', g.display_name, 'seats', g.seats_allocated, 'status', r.status,
    'attending', r.attending_count, 'table', (select t.name from public.seating_tables t where t.id = g.table_id),
    'arrived', coalesce((select sum(c.people_count) from public.checkins c where c.group_id = g.id), 0)
  )
  from public.guest_groups g join public.rsvps r on r.group_id = g.id
  where g.wedding_id = p_wedding_id and length(trim(p_q)) >= 2
    and (g.display_name ilike '%' || trim(p_q) || '%'
         or exists (select 1 from public.guests x where x.group_id = g.id and x.full_name ilike '%' || trim(p_q) || '%'))
  order by g.display_name
  limit 20;
$$;

-- Registra llegadas (el trigger checkins_limit impide superar los cupos).
create or replace function public.checkin_register(p_wedding_id uuid, p_group_id uuid, p_people int, p_device text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform set_config('app.actor_type', 'system', true);
  if not exists (select 1 from public.guest_groups where id = p_group_id and wedding_id = p_wedding_id) then
    raise exception 'GROUP_NOT_FOUND' using errcode = 'P0001';
  end if;
  insert into public.checkins (wedding_id, group_id, people_count, device_label)
  values (p_wedding_id, p_group_id, p_people, left(p_device, 60));
  return (select jsonb_build_object(
    'arrived_people', coalesce(sum(c.people_count), 0),
    'arrived_groups', count(distinct c.group_id)
  ) from public.checkins c where c.wedding_id = p_wedding_id);
end;
$$;

revoke execute on function public.checkin_verify_pin(text, text, text) from public, anon, authenticated;
revoke execute on function public.checkin_lookup(uuid, text) from public, anon, authenticated;
revoke execute on function public.checkin_search(uuid, text) from public, anon, authenticated;
revoke execute on function public.checkin_register(uuid, uuid, int, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Álbum de fotos de invitados (QR en las mesas)
-- ---------------------------------------------------------------------------
create or replace function public.album_wedding(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'wedding_id', w.id,
    'title', coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')),
    'template_code', (select t.code from public.templates t where t.id = w.template_id),
    'palette_key', w.palette_key,
    'open', public.feature_enabled(w.features -> 'photo_album') and not public.wedding_is_closed(w)
  )
  from public.weddings w where w.album_code = p_code;
$$;
grant execute on function public.album_wedding(text) to anon, authenticated;

create or replace function public.album_add_photo(p_code text, p_path text, p_uploader text, p_ip_hash text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wedding uuid;
  v_id uuid;
begin
  perform set_config('app.actor_type', 'guest', true);
  select (public.album_wedding(p_code) ->> 'wedding_id')::uuid into v_wedding;
  if v_wedding is null or not (public.album_wedding(p_code) ->> 'open')::boolean then
    raise exception 'ALBUM_CLOSED' using errcode = 'P0001';
  end if;
  if not starts_with(p_path, v_wedding::text || '/album-') then
    raise exception 'INVALID_PATH' using errcode = 'P0001';
  end if;
  if not public.check_rate_limit('album:' || coalesce(left(p_ip_hash, 64), p_code), 80, 3600) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  insert into public.photos (wedding_id, kind, storage_path, uploader_name)
  values (v_wedding, 'album_invitados', p_path, nullif(left(trim(p_uploader), 60), ''))
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.album_add_photo(text, text, text, text) from public, anon, authenticated;

-- La pareja puede ocultar fotos de su álbum.
create policy photos_client_hide on public.photos for update to authenticated
  using (public.is_client_of(wedding_id) and kind = 'album_invitados')
  with check (public.is_client_of(wedding_id) and kind = 'album_invitados');

-- ---------------------------------------------------------------------------
-- Privacidad: anonimizar los datos personales de los invitados de una boda (a solicitud)
-- ---------------------------------------------------------------------------
create or replace function public.anonymize_wedding_guests(p_wedding_id uuid)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_super_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  with numbered as (
    select id, row_number() over (order by seq) as n from public.guest_groups where wedding_id = p_wedding_id
  )
  update public.guest_groups g set
    display_name = 'Invitado ' || numbered.n, phone_e164 = null, email = null, internal_notes = null, timezone = null
  from numbered where g.id = numbered.id;
  get diagnostics v_count = row_count;
  update public.guests set full_name = null, allergies = null where wedding_id = p_wedding_id;
  update public.rsvps set message_to_couple = null where wedding_id = p_wedding_id;
  update public.messages set phone_e164 = null, body = null, payload = null where wedding_id = p_wedding_id;
  delete from public.inbox_threads where wedding_id = p_wedding_id;
  update public.rsvp_history set snapshot = jsonb_build_object('anonymized', true), ip_hash = null where wedding_id = p_wedding_id;
  return v_count;
end;
$$;
revoke execute on function public.anonymize_wedding_guests(uuid) from public, anon;
grant execute on function public.anonymize_wedding_guests(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime / versión: incluir llegadas (check-in) y fotos del álbum
-- ---------------------------------------------------------------------------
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
    (select max(updated_at)::text from public.reminder_jobs where wedding_id = p_wedding_id),
    (select count(*)::text from public.checkins where wedding_id = p_wedding_id),
    (select count(*)::text from public.photos where wedding_id = p_wedding_id),
    (select count(*)::text from public.seating_tables where wedding_id = p_wedding_id)
  );
$$;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'photos') then
    alter publication supabase_realtime add table public.photos;
  end if;
end;
$$;
