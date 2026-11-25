-- =============================================================================
-- 0700 · Límite de usuarios de la pareja: no contar al mismo usuario
-- El trigger BEFORE corre antes de detectar el conflicto de "on conflict do nothing":
-- re-agregar a alguien que ya es miembro disparaba MAX_CLIENT_USERS.
-- =============================================================================
create or replace function public.tg_wedding_members_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max int;
  v_count int;
begin
  if new.member_role <> 'client' then
    return new;
  end if;
  select coalesce((w.features ->> 'max_client_users')::int, 2) into v_max
  from public.weddings w where w.id = new.wedding_id;
  select count(*) into v_count
  from public.wedding_members m
  where m.wedding_id = new.wedding_id and m.member_role = 'client'
    and m.id <> new.id and m.user_id <> new.user_id;
  if v_count >= v_max then
    raise exception 'MAX_CLIENT_USERS' using errcode = '23514',
      hint = format('Esta boda admite hasta %s usuarios de la pareja.', v_max);
  end if;
  return new;
end;
$$;
