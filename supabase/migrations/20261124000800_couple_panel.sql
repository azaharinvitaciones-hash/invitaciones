-- =============================================================================
-- 0800 · Panel de la pareja (fase 4)
-- =============================================================================

-- La pareja también puede ver la vista previa de su invitación (antes de aprobarla).
create or replace function public.preview_invitation(p_wedding_id uuid, p_language text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  w public.weddings;
begin
  if not public.can_read_wedding(p_wedding_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into w from public.weddings where id = p_wedding_id;
  return jsonb_build_object(
    'closed', false,
    'wedding', public.invitation_wedding_json(w),
    'group', jsonb_build_object(
      'display_name', 'Familia Ejemplo',
      'seats_allocated', 4,
      'language', coalesce(p_language, w.default_language),
      'table_name', null,
      'guests', '[]'::jsonb
    ),
    'rsvp', jsonb_build_object(
      'status', 'pendiente', 'attending_count', 0, 'message_to_couple', null, 'responded_at', null, 'can_edit', true
    ),
    'pass_code', null
  );
end;
$$;

-- Ocultar/mostrar un mensaje del muro de felicitaciones (la pareja no puede editar rsvps directamente).
create or replace function public.set_message_hidden(p_group_id uuid, p_hidden boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wedding uuid;
begin
  select r.wedding_id into v_wedding from public.rsvps r where r.group_id = p_group_id;
  if v_wedding is null or not public.can_read_wedding(v_wedding) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.rsvps set message_hidden = p_hidden where group_id = p_group_id;
end;
$$;
revoke execute on function public.set_message_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_message_hidden(uuid, boolean) to authenticated;

-- La pareja aprueba el diseño: solo cuando el proyecto está "en revisión".
create or replace function public.approve_design(p_wedding_id uuid, p_comment text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status public.wedding_status;
begin
  if not public.is_client_of(p_wedding_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select status into v_status from public.weddings where id = p_wedding_id for update;
  if v_status <> 'en_revision' then
    raise exception 'NOT_IN_REVIEW' using errcode = 'P0001';
  end if;
  insert into public.design_approvals (wedding_id, approved_by, comment)
  values (p_wedding_id, auth.uid(), nullif(left(trim(p_comment), 1000), ''));
  update public.weddings set status = 'aprobada' where id = p_wedding_id;
end;
$$;
revoke execute on function public.approve_design(uuid, text) from public, anon;
grant execute on function public.approve_design(uuid, text) to authenticated;

-- Rondas de cambios de diseño usadas vs incluidas en el paquete.
create or replace function public.design_rounds_usage(p_wedding_id uuid)
returns table (used int, included int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.change_requests c
      where c.wedding_id = p_wedding_id and c.counts_as_design_round and c.status = 'resuelta'),
    coalesce((select (w.features ->> 'design_rounds')::int from public.weddings w where w.id = p_wedding_id), 0)
  where public.can_read_wedding(p_wedding_id);
$$;
grant execute on function public.design_rounds_usage(uuid) to authenticated;

-- "Versión" de los datos de una boda: el panel en modo local la consulta para refrescarse.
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
    (select status::text from public.weddings where id = p_wedding_id)
  );
$$;
grant execute on function public.wedding_data_version(uuid) to authenticated;

-- Realtime: también los cambios de estado de la boda (aprobación, envío).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'weddings'
  ) then
    alter publication supabase_realtime add table public.weddings;
  end if;
end;
$$;
