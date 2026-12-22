-- =============================================================================
-- 20261222 · WhatsApp: identificadores de usuario de Meta (BSUID)
-- Meta identifica a cada persona con un BSUID (from_user_id) y a veces omite su teléfono.
-- Guardamos la relación BSUID → teléfono cada vez que Meta manda ambos, para reconocer
-- después los mensajes que llegan sin teléfono. Solo agrega una tabla; no toca datos.
-- =============================================================================

create table if not exists public.wa_user_ids (
  user_id text primary key,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  updated_at timestamptz not null default now()
);
create index if not exists wa_user_ids_phone_idx on public.wa_user_ids (phone_e164);
-- Solo el servidor la usa: RLS sin políticas y sin permisos para la API.
alter table public.wa_user_ids enable row level security;
revoke all on public.wa_user_ids from public, anon, authenticated;

-- Si el usuario cambia de número, Meta regenera el BSUID: el par más reciente manda.
create or replace function public.wa_link_user(p_user_id text, p_phone text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.wa_user_ids (user_id, phone_e164) values (p_user_id, p_phone)
  on conflict (user_id) do update set phone_e164 = excluded.phone_e164, updated_at = now();
$$;

create or replace function public.wa_phone_for_user(p_user_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select phone_e164 from public.wa_user_ids where user_id = p_user_id;
$$;

revoke execute on function public.wa_link_user(text, text) from public, anon, authenticated;
revoke execute on function public.wa_phone_for_user(text) from public, anon, authenticated;
