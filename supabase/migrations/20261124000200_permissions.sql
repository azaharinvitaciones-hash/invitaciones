-- =============================================================================
-- 0200 · Permisos: funciones de acceso, features, triggers de consistencia, RLS
-- =============================================================================

-- ---------------------------------------------------------------------------
-- ¿La sesión actual es de un usuario de la API (anon/authenticated)?
-- Dentro de funciones SECURITY DEFINER, current_user es el dueño (postgres),
-- así que los guardas de columnas no aplican a las RPC, que validan por su cuenta.
-- IMPORTANTE: los triggers que usan esta función deben ser SECURITY INVOKER.
-- ---------------------------------------------------------------------------
create or replace function public.is_api_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('authenticated', 'anon');
$$;

-- ---------------------------------------------------------------------------
-- Funciones de acceso (SECURITY DEFINER para evitar recursión de RLS)
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'super_admin', false);
$$;

-- Staff o super admin (rol global)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('staff', 'super_admin'), false);
$$;

-- Staff asignado a la boda (o super admin). Las demos son visibles para todo el staff.
create or replace function public.is_staff_of(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_super_admin()
    or (
      public.current_app_role() = 'staff'
      and exists (
        select 1
        from public.weddings w
        where w.id = p_wedding_id
          and (
            w.responsible_staff_id = auth.uid()
            or w.created_by = auth.uid()
            or w.is_demo
            or exists (
              select 1 from public.wedding_members m
              where m.wedding_id = w.id and m.user_id = auth.uid() and m.member_role = 'staff'
            )
          )
      )
    );
$$;

create or replace function public.is_client_of(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'client', false)
    and exists (
      select 1 from public.wedding_members m
      where m.wedding_id = p_wedding_id and m.user_id = auth.uid() and m.member_role = 'client'
    );
$$;

create or replace function public.can_read_wedding(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_staff_of(p_wedding_id) or public.is_client_of(p_wedding_id);
$$;

-- Pareja con permiso de editar invitados (interruptor por boda)
create or replace function public.client_can_edit_guests_of(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_client_of(p_wedding_id)
    and coalesce((select w.client_can_edit_guests from public.weddings w where w.id = p_wedding_id), false);
$$;

create or replace function public.shares_wedding_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.wedding_members other
    where other.user_id = p_user_id
      and public.can_read_wedding(other.wedding_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- Features
-- ---------------------------------------------------------------------------

-- Valor "activo": true, número > 0, texto distinto de 'no'/'none'/''.
create or replace function public.feature_enabled(p_value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case jsonb_typeof(p_value)
    when 'boolean' then p_value::text::boolean
    when 'number' then (p_value::text)::numeric > 0
    when 'string' then (p_value #>> '{}') not in ('', 'no', 'none')
    else false
  end;
$$;

create or replace function public.has_feature(p_wedding_id uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.feature_enabled(w.features -> p_key), false)
  from public.weddings w
  where w.id = p_wedding_id;
$$;

-- plan.features || addons.features_patch (orden por sort) || feature_overrides
create or replace function public.compute_wedding_features(p_wedding_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(p.features, '{}'::jsonb)
    || coalesce(
      (
        select jsonb_object_agg(e.key, e.value order by a.sort)
        from public.wedding_addons wa
        join public.addons a on a.id = wa.addon_id
        cross join lateral jsonb_each(a.features_patch) e
        where wa.wedding_id = w.id
      ),
      '{}'::jsonb
    )
    || coalesce(w.feature_overrides, '{}'::jsonb)
  from public.weddings w
  left join public.plans p on p.id = w.plan_id
  where w.id = p_wedding_id;
$$;

create or replace function public.tg_weddings_features()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan_features jsonb := '{}'::jsonb;
  addon_features jsonb := '{}'::jsonb;
begin
  if new.plan_id is not null then
    select p.features into plan_features from public.plans p where p.id = new.plan_id;
  end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(e.key, e.value order by a.sort), '{}'::jsonb)
      into addon_features
    from public.wedding_addons wa
    join public.addons a on a.id = wa.addon_id
    cross join lateral jsonb_each(a.features_patch) e
    where wa.wedding_id = new.id;
  end if;
  new.features := coalesce(plan_features, '{}'::jsonb) || addon_features || coalesce(new.feature_overrides, '{}'::jsonb);
  return new;
end;
$$;

-- Nombre con prefijo z: los triggers BEFORE corren en orden alfabético y este debe ir al final.
create trigger weddings_z_features
before insert or update of plan_id, feature_overrides on public.weddings
for each row execute function public.tg_weddings_features();

create or replace function public.tg_wedding_addons_recompute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wid uuid := coalesce(new.wedding_id, old.wedding_id);
begin
  update public.weddings set features = public.compute_wedding_features(wid) where id = wid;
  return null;
end;
$$;

create trigger wedding_addons_recompute
after insert or delete on public.wedding_addons
for each row execute function public.tg_wedding_addons_recompute();

-- ---------------------------------------------------------------------------
-- Perfiles: se crean al registrar el usuario en Auth.
-- El rol viene de app_metadata (solo lo escribe el service role), nunca de user_metadata.
-- ---------------------------------------------------------------------------
create or replace function public.tg_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', '')::public.app_role, 'client');
  v_org uuid := (select id from public.organizations order by created_at limit 1);
begin
  insert into public.profiles (id, organization_id, role, email, full_name)
  values (new.id, v_org, v_role, new.email, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.tg_handle_new_user();

-- ---------------------------------------------------------------------------
-- Guardas de columnas sensibles en weddings
-- ---------------------------------------------------------------------------
create or replace function public.tg_weddings_guard()
returns trigger
language plpgsql
security invoker  -- invoker: debe ver el rol real de quien llama (ver is_api_user)
set search_path = ''
as $$
begin
  if not public.is_api_user() or public.is_super_admin() then
    return new;
  end if;
  -- Staff: no toca paquete, features, organización ni el interruptor de edición de la pareja.
  if new.plan_id is distinct from old.plan_id
     or new.feature_overrides is distinct from old.feature_overrides
     or new.features is distinct from old.features
     or new.organization_id is distinct from old.organization_id
     or new.client_can_edit_guests is distinct from old.client_can_edit_guests
     or new.checkin_code is distinct from old.checkin_code
     or new.album_code is distinct from old.album_code then
    raise exception 'FORBIDDEN_COLUMNS' using errcode = '42501',
      hint = 'Solo el super admin puede cambiar paquete, features o permisos de la boda.';
  end if;
  return new;
end;
$$;

create trigger weddings_guard
before update on public.weddings
for each row execute function public.tg_weddings_guard();

-- En insert por staff: se fuerza responsable/creador y features calculadas.
create or replace function public.tg_weddings_insert_defaults()
returns trigger
language plpgsql
security invoker  -- invoker: debe ver el rol real de quien llama (ver is_api_user)
set search_path = ''
as $$
begin
  if public.is_api_user() then
    new.created_by := auth.uid();
    if not public.is_super_admin() then
      new.responsible_staff_id := coalesce(new.responsible_staff_id, auth.uid());
      new.feature_overrides := '{}'::jsonb;
      new.client_can_edit_guests := false;
    end if;
  end if;
  if new.organization_id is null then
    new.organization_id := (select id from public.organizations order by created_at limit 1);
  end if;
  return new;
end;
$$;

create trigger weddings_insert_defaults
before insert on public.weddings
for each row execute function public.tg_weddings_insert_defaults();

-- Crea la fila de secretos al crear la boda.
create or replace function public.tg_weddings_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.wedding_secrets (wedding_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;

create trigger weddings_after_insert
after insert on public.weddings
for each row execute function public.tg_weddings_after_insert();

-- ---------------------------------------------------------------------------
-- Máximo de usuarios cliente por boda (features.max_client_users, por defecto 2)
-- ---------------------------------------------------------------------------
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
  where m.wedding_id = new.wedding_id and m.member_role = 'client' and m.id <> new.id;
  if v_count >= v_max then
    raise exception 'MAX_CLIENT_USERS' using errcode = '23514',
      hint = format('Esta boda admite hasta %s usuarios de la pareja.', v_max);
  end if;
  return new;
end;
$$;

create trigger wedding_members_limit
before insert or update on public.wedding_members
for each row execute function public.tg_wedding_members_limit();

-- ---------------------------------------------------------------------------
-- Consistencia de invitados
-- ---------------------------------------------------------------------------

-- wedding_id siempre igual al del grupo (no se puede "mover" una fila a otra boda).
create or replace function public.tg_set_wedding_from_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select g.wedding_id into new.wedding_id from public.guest_groups g where g.id = new.group_id;
  if new.wedding_id is null then
    raise exception 'GROUP_NOT_FOUND' using errcode = '23503';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['guests', 'rsvps', 'rsvp_history', 'invitation_views', 'reminder_jobs', 'checkins'] loop
    execute format(
      'create trigger set_wedding_from_group before insert or update of group_id on public.%I
       for each row execute function public.tg_set_wedding_from_group()',
      t
    );
  end loop;
end;
$$;

-- Al crear un grupo se crea su RSVP en "pendiente".
create or replace function public.tg_guest_groups_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.rsvps (group_id, wedding_id) values (new.id, new.wedding_id) on conflict do nothing;
  return null;
end;
$$;

create trigger guest_groups_after_insert
after insert on public.guest_groups
for each row execute function public.tg_guest_groups_after_insert();

-- Guardas de grupos: no cambiar de boda; tokens solo los cambia staff; la mesa debe ser de la misma boda;
-- no reducir cupos por debajo de lo confirmado.
create or replace function public.tg_guest_groups_guard()
returns trigger
language plpgsql
security invoker  -- invoker: debe ver el rol real de quien llama (ver is_api_user)
set search_path = ''
as $$
declare
  v_attending int;
begin
  if tg_op = 'UPDATE' then
    if new.wedding_id <> old.wedding_id then
      raise exception 'IMMUTABLE_WEDDING' using errcode = '42501';
    end if;
    if public.is_api_user() and not public.is_staff_of(new.wedding_id)
       and (new.token <> old.token or new.pass_code <> old.pass_code) then
      raise exception 'FORBIDDEN_COLUMNS' using errcode = '42501';
    end if;
    if new.seats_allocated < old.seats_allocated then
      select r.attending_count into v_attending from public.rsvps r where r.group_id = new.id;
      if coalesce(v_attending, 0) > new.seats_allocated then
        raise exception 'SEATS_BELOW_CONFIRMED' using errcode = '23514',
          hint = 'El grupo ya confirmó más personas que los cupos nuevos.';
      end if;
    end if;
  end if;
  if new.table_id is not null and not exists (
    select 1 from public.seating_tables t where t.id = new.table_id and t.wedding_id = new.wedding_id
  ) then
    raise exception 'TABLE_OTHER_WEDDING' using errcode = '23503';
  end if;
  -- La pareja (si tiene permiso) no puede tocar notas internas ni bajas.
  if tg_op = 'INSERT' and public.is_api_user() and not public.is_staff_of(new.wedding_id) then
    new.source := 'client';
  end if;
  return new;
end;
$$;

create trigger guest_groups_guard
before insert or update on public.guest_groups
for each row execute function public.tg_guest_groups_guard();

-- Cupos: nunca más asistentes que cupos (incluso por SQL directo).
create or replace function public.tg_rsvps_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seats int;
begin
  select g.seats_allocated into v_seats from public.guest_groups g where g.id = new.group_id;
  if new.attending_count > v_seats then
    raise exception 'SEATS_EXCEEDED' using errcode = '23514',
      hint = format('Este grupo tiene %s cupos.', v_seats);
  end if;
  return new;
end;
$$;

create trigger rsvps_seats
before insert or update on public.rsvps
for each row execute function public.tg_rsvps_seats();

-- Check-in: no registrar más personas que los cupos del grupo.
create or replace function public.tg_checkins_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seats int;
  v_already int;
begin
  select g.seats_allocated into v_seats from public.guest_groups g where g.id = new.group_id;
  select coalesce(sum(c.people_count), 0) into v_already from public.checkins c where c.group_id = new.group_id;
  if v_already + new.people_count > v_seats then
    raise exception 'CHECKIN_EXCEEDS_SEATS' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger checkins_limit
before insert on public.checkins
for each row execute function public.tg_checkins_limit();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizations', 'profiles', 'plans', 'addons', 'templates', 'country_settings', 'weddings',
    'wedding_secrets', 'wedding_members', 'wedding_addons', 'wedding_payments', 'venues',
    'seating_tables', 'guest_groups', 'guests', 'rsvps', 'rsvp_history', 'invitation_views',
    'wa_templates', 'send_batches', 'reminder_rules', 'messages', 'reminder_jobs', 'inbox_threads',
    'quick_replies', 'change_requests', 'design_approvals', 'photos', 'checkins', 'rate_limits',
    'audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Privilegios explícitos (no depender de los grants por defecto del proyecto).
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant select on public.plans, public.addons, public.templates, public.country_settings to anon;
-- Tablas que solo se escriben por funciones del servidor
revoke insert, update, delete on public.rsvp_history, public.audit_log, public.rate_limits, public.invitation_views
  from authenticated;
revoke select on public.rate_limits from authenticated;
-- Perfiles: el usuario solo puede editar nombre y teléfono propios.
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- organizations
create policy org_select on public.organizations for select to authenticated
  using (id = (select p.organization_id from public.profiles p where p.id = auth.uid()));
create policy org_admin on public.organizations for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin() or public.shares_wedding_with(id)
         or (public.is_staff() and role in ('staff', 'super_admin')));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Catálogo: lectura pública de lo activo; escritura solo super admin.
create policy plans_read on public.plans for select to anon, authenticated
  using (is_active or public.is_staff());
create policy plans_admin on public.plans for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy addons_read on public.addons for select to anon, authenticated
  using (is_active or public.is_staff());
create policy addons_admin on public.addons for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy templates_read on public.templates for select to anon, authenticated
  using (is_active or public.is_staff());
create policy templates_admin on public.templates for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy country_read on public.country_settings for select to anon, authenticated
  using (true);
create policy country_admin on public.country_settings for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- weddings
create policy weddings_select on public.weddings for select to authenticated
  using (public.can_read_wedding(id));
create policy weddings_insert on public.weddings for insert to authenticated
  with check (public.is_staff());
create policy weddings_update on public.weddings for update to authenticated
  using (public.is_staff_of(id)) with check (public.is_staff_of(id));
create policy weddings_delete on public.weddings for delete to authenticated
  using (public.is_super_admin());

-- wedding_secrets: solo staff de la boda
create policy secrets_staff on public.wedding_secrets for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

-- wedding_members
create policy members_select on public.wedding_members for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy members_insert on public.wedding_members for insert to authenticated
  with check (public.is_staff_of(wedding_id) and (member_role = 'client' or public.is_super_admin()));
create policy members_delete on public.wedding_members for delete to authenticated
  using (public.is_staff_of(wedding_id) and (member_role = 'client' or public.is_super_admin()));
create policy members_update on public.wedding_members for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- wedding_addons: lectura para la boda; escritura solo super admin
create policy addons_w_select on public.wedding_addons for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy addons_w_admin on public.wedding_addons for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- wedding_payments: facturación solo super admin
create policy payments_admin on public.wedding_payments for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Tablas de contenido de la boda: lectura boda, escritura staff
create policy venues_select on public.venues for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy venues_write on public.venues for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

create policy tables_select on public.seating_tables for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy tables_write on public.seating_tables for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

-- guest_groups / guests: staff siempre; pareja solo con el interruptor (alta y edición, sin borrar)
create policy groups_select on public.guest_groups for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy groups_insert on public.guest_groups for insert to authenticated
  with check (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id));
create policy groups_update on public.guest_groups for update to authenticated
  using (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id))
  with check (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id));
create policy groups_delete on public.guest_groups for delete to authenticated
  using (public.is_staff_of(wedding_id));

create policy guests_select on public.guests for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy guests_insert on public.guests for insert to authenticated
  with check (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id));
create policy guests_update on public.guests for update to authenticated
  using (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id))
  with check (public.is_staff_of(wedding_id) or public.client_can_edit_guests_of(wedding_id));
create policy guests_delete on public.guests for delete to authenticated
  using (public.is_staff_of(wedding_id));

-- rsvps: lectura boda; staff puede registrar respuestas tomadas por teléfono
create policy rsvps_select on public.rsvps for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy rsvps_update on public.rsvps for update to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));
-- La pareja puede ocultar mensajes del muro (solo la columna message_hidden, vía RPC).

create policy rsvp_history_select on public.rsvp_history for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy views_select on public.invitation_views for select to authenticated
  using (public.can_read_wedding(wedding_id));

-- Mensajería
create policy wa_templates_select on public.wa_templates for select to authenticated
  using (public.is_staff());
create policy wa_templates_admin on public.wa_templates for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy batches_staff on public.send_batches for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));
create policy rules_select on public.reminder_rules for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy rules_staff on public.reminder_rules for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));
create policy jobs_staff on public.reminder_jobs for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

-- La pareja ve el historial de envíos (salientes), no la bandeja de entrada.
create policy messages_select on public.messages for select to authenticated
  using (public.is_staff_of(wedding_id) or (direction = 'saliente' and public.is_client_of(wedding_id)));
create policy messages_staff on public.messages for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

create policy threads_staff on public.inbox_threads for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));
create policy quick_replies_select on public.quick_replies for select to authenticated
  using (public.is_staff() and (wedding_id is null or public.is_staff_of(wedding_id)));
create policy quick_replies_write on public.quick_replies for all to authenticated
  using (public.is_staff() and (wedding_id is null and public.is_super_admin() or public.is_staff_of(wedding_id)))
  with check (public.is_staff() and (wedding_id is null and public.is_super_admin() or public.is_staff_of(wedding_id)));

-- Operación
create policy cr_select on public.change_requests for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy cr_insert on public.change_requests for insert to authenticated
  with check (public.can_read_wedding(wedding_id) and requested_by = auth.uid()
              and (public.is_staff_of(wedding_id) or (status = 'abierta' and assigned_to is null)));
create policy cr_update on public.change_requests for update to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));
create policy cr_delete on public.change_requests for delete to authenticated
  using (public.is_super_admin());

create policy approvals_select on public.design_approvals for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy approvals_insert on public.design_approvals for insert to authenticated
  with check (public.is_client_of(wedding_id) and approved_by = auth.uid());

create policy photos_select on public.photos for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy photos_staff on public.photos for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

create policy checkins_select on public.checkins for select to authenticated
  using (public.can_read_wedding(wedding_id));
create policy checkins_staff on public.checkins for all to authenticated
  using (public.is_staff_of(wedding_id)) with check (public.is_staff_of(wedding_id));

-- audit_log: super admin todo; staff lo de sus bodas
create policy audit_select on public.audit_log for select to authenticated
  using (public.is_super_admin() or (wedding_id is not null and public.is_staff_of(wedding_id)));

-- rate_limits: sin políticas (solo funciones del servidor)

-- ---------------------------------------------------------------------------
-- Ejecución de funciones: las internas no se exponen por la API.
-- ---------------------------------------------------------------------------
revoke execute on function public.compute_wedding_features(uuid) from public, anon, authenticated;
revoke execute on function public.gen_token(int) from anon;
revoke execute on function public.gen_short_code(int) from anon;
