-- =============================================================================
-- 20261222 · WhatsApp: mensajes sin asignar
-- Mensajes que no se pueden asociar a un invitado: llegaron sin teléfono (solo BSUID)
-- o de un número que no es invitado de ninguna boda. El equipo los ve y los asigna.
-- Al asignar: el mensaje pasa a la bandeja de esa boda y se aprende el BSUID.
-- Solo agrega una tabla y funciones; no toca datos.
-- =============================================================================

create table if not exists public.wa_unassigned (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text not null unique,
  phone_e164 text,
  user_id text,
  profile_name text,
  body text,
  payload jsonb,
  received_at timestamptz not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('asignado', 'descartado')),
  resolved_group_id uuid references public.guest_groups (id) on delete set null,
  resolved_by uuid references public.profiles (id) on delete set null
);
create index if not exists wa_unassigned_open_idx on public.wa_unassigned (received_at desc) where resolved_at is null;

-- Lo ve todo el equipo (no pertenece a ninguna boda); solo se cambia con las funciones de abajo.
alter table public.wa_unassigned enable row level security;
revoke all on public.wa_unassigned from public, anon, authenticated;
grant select on public.wa_unassigned to authenticated;
drop policy if exists wa_unassigned_staff on public.wa_unassigned;
create policy wa_unassigned_staff on public.wa_unassigned for select to authenticated using (public.is_staff());

-- Lo llama el servidor (webhook). Repetido = se ignora.
create or replace function public.wa_store_unassigned(
  p_wa_id text, p_phone text, p_user_id text, p_name text, p_body text, p_at timestamptz, p_payload jsonb default null
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.wa_unassigned (wa_message_id, phone_e164, user_id, profile_name, body, payload, received_at)
  values (p_wa_id, p_phone, p_user_id, left(p_name, 120), left(p_body, 4000), p_payload, p_at)
  on conflict (wa_message_id) do nothing;
$$;

-- El equipo asigna el mensaje a un invitado de una boda que gestiona.
create or replace function public.wa_assign_unassigned(p_id uuid, p_group uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  u public.wa_unassigned;
  v_wedding uuid;
  v_phone text;
  v_word text;
begin
  select * into u from public.wa_unassigned where id = p_id and resolved_at is null for update;
  if not found then
    raise exception 'UNASSIGNED_NOT_FOUND' using errcode = 'P0002';
  end if;
  select g.wedding_id, g.phone_e164 into v_wedding, v_phone from public.guest_groups g where g.id = p_group;
  if v_wedding is null or not public.is_staff_of(v_wedding) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if v_phone is null then
    raise exception 'PHONE_REQUIRED' using errcode = '23514';
  end if;
  if u.phone_e164 is not null and not (u.phone_e164 = any (public.wa_phone_variants(v_phone))) then
    raise exception 'PHONE_MISMATCH' using errcode = '23514';
  end if;

  perform set_config('app.actor_type', 'user', true);
  if u.user_id is not null then
    perform public.wa_link_user(u.user_id, v_phone);
  end if;

  insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, payload, created_at)
  values (v_wedding, p_group, 'entrante', 'whatsapp_api', 'recibido', v_phone, u.wa_message_id, u.body, u.payload, u.received_at)
  on conflict (wa_message_id) do nothing;

  insert into public.inbox_threads (wedding_id, group_id, phone_e164, last_message_at, unread_count, is_closed)
  values (v_wedding, p_group, v_phone, u.received_at, 1, false)
  on conflict (wedding_id, phone_e164) do update
    set last_message_at = greatest(public.inbox_threads.last_message_at, excluded.last_message_at),
        unread_count = public.inbox_threads.unread_count + 1,
        group_id = coalesce(public.inbox_threads.group_id, excluded.group_id),
        is_closed = false;

  -- Si el mensaje era BAJA, se aplica igual que en el webhook.
  v_word := btrim(regexp_replace(lower(coalesce(u.body, '')), '[[:space:][:punct:]¡¿“”«»]+', ' ', 'g'));
  if v_word in ('baja', 'stop', 'no mas', 'no más', 'cancelar', 'darme de baja') then
    insert into public.wa_opt_outs (phone_e164, opted_out_at) values (v_phone, u.received_at) on conflict do nothing;
    update public.guest_groups set opted_out_at = u.received_at
    where phone_e164 = any (public.wa_phone_variants(v_phone)) and opted_out_at is null;
    update public.messages set status = 'fallido', error_code = 'BAJA', error_detail = 'El invitado pidió no recibir más mensajes.'
    where phone_e164 = any (public.wa_phone_variants(v_phone)) and status = 'en_cola' and direction = 'saliente' and locked_at is null;
  end if;

  update public.wa_unassigned
    set resolved_at = now(), resolution = 'asignado', resolved_group_id = p_group, resolved_by = auth.uid()
    where id = p_id;
  return v_wedding;
end;
$$;

create or replace function public.wa_discard_unassigned(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.wa_unassigned set resolved_at = now(), resolution = 'descartado', resolved_by = auth.uid()
  where id = p_id and resolved_at is null;
  if not found then
    raise exception 'UNASSIGNED_NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.wa_store_unassigned(text, text, text, text, text, timestamptz, jsonb) from public, anon, authenticated;
revoke execute on function public.wa_assign_unassigned(uuid, uuid) from public, anon;
revoke execute on function public.wa_discard_unassigned(uuid) from public, anon;
grant execute on function public.wa_assign_unassigned(uuid, uuid) to authenticated;
grant execute on function public.wa_discard_unassigned(uuid) to authenticated;
