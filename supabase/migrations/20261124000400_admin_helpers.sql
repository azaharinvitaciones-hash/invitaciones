-- =============================================================================
-- 0400 · Ayudas del panel admin (fase 3)
-- =============================================================================

-- Slug único sin exponer las bodas ajenas (el staff no las ve por RLS).
-- Devuelve el slug base o el siguiente libre: base-2, base-3…
create or replace function public.unique_wedding_slug(p_base text, p_exclude uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text := left(coalesce(nullif(regexp_replace(lower(p_base), '[^a-z0-9-]+', '-', 'g'), ''), 'boda'), 60);
  v_slug text;
  i int := 1;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  v_base := trim(both '-' from v_base);
  v_slug := v_base;
  while exists (select 1 from public.weddings w where w.slug = v_slug and w.id is distinct from p_exclude) loop
    i := i + 1;
    v_slug := v_base || '-' || i;
  end loop;
  return v_slug;
end;
$$;
revoke execute on function public.unique_wedding_slug(text, uuid) from public, anon;
grant execute on function public.unique_wedding_slug(text, uuid) to authenticated;

-- Resumen de invitados por boda (para listados del admin), respetando RLS del que consulta.
create or replace view public.wedding_guest_stats
with (security_invoker = true)
as
select
  g.wedding_id,
  count(*)::int as groups,
  coalesce(sum(g.seats_allocated), 0)::int as seats,
  count(*) filter (where r.status = 'confirmado')::int as confirmed_groups,
  count(*) filter (where r.status = 'rechazado')::int as declined_groups,
  count(*) filter (where r.status = 'pendiente')::int as pending_groups,
  coalesce(sum(r.attending_count), 0)::int as people_confirmed,
  count(*) filter (where g.invitation_sent_at is not null)::int as sent,
  count(*) filter (where g.first_opened_at is not null)::int as opened
from public.guest_groups g
join public.rsvps r on r.group_id = g.id
group by g.wedding_id;

grant select on public.wedding_guest_stats to authenticated;
