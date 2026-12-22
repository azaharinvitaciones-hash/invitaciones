-- =============================================================================
-- SETUP COMPLETO · generado por `npm run db:bundle`. No editar a mano.
-- Incluye: 20261124000100_base.sql, 20261124000200_permissions.sql, 20261124000300_guest_rpc_audit.sql, 20261124000400_admin_helpers.sql, 20261124000500_preview.sql, 20261124000600_import_order.sql, 20261124000700_members_limit_fix.sql, 20261124000800_couple_panel.sql, 20261124000900_whatsapp.sql, 20261124001000_extras.sql, 20261124001100_landing.sql, 20261124001200_custom_message.sql, 20261220000100_whatsapp_cloud.sql, 20261222000100_whatsapp_bsuid.sql, 20261222000200_whatsapp_unassigned.sql y seed.sql
-- Ejecutar UNA vez en un proyecto vacío (SQL Editor → New query → Run).
-- =============================================================================

-- >>> 20261124000100_base.sql
-- =============================================================================
-- 0100 · Base: extensiones, enums, utilidades y tablas
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('super_admin', 'staff', 'client');
create type public.member_role as enum ('client', 'staff');
create type public.wedding_status as enum (
  'demo', 'pagada', 'en_diseno', 'en_revision', 'aprobada', 'enviada', 'evento_pasado', 'archivada'
);
create type public.event_type as enum ('boda', 'quince');
create type public.rsvp_status as enum ('pendiente', 'confirmado', 'rechazado');
create type public.message_direction as enum ('saliente', 'entrante');
create type public.message_status as enum ('en_cola', 'enviado', 'entregado', 'leido', 'fallido', 'recibido');
create type public.message_channel as enum ('whatsapp_api', 'wa_me_manual');
create type public.job_status as enum ('programado', 'enviando', 'enviado', 'omitido', 'fallido');
create type public.change_req_type as enum ('diseno', 'agregar_invitados', 'quitar_invitados', 'corregir_datos', 'otro');
create type public.change_req_status as enum ('abierta', 'en_progreso', 'resuelta', 'rechazada');
create type public.payment_status as enum ('pendiente', 'parcial', 'pagado', 'reembolsado');
create type public.payment_provider as enum ('whop', 'transferencia', 'efectivo', 'otro');
create type public.venue_kind as enum ('ceremonia', 'recepcion', 'otro');
create type public.guest_source as enum ('import', 'manual', 'client', 'rsvp', 'seed');
create type public.photo_kind as enum ('galeria', 'album_invitados');
create type public.wa_template_purpose as enum ('invitacion', 'recordatorio', 'pase', 'save_the_date', 'otro');

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

-- Token aleatorio en base64url. 18 bytes = 144 bits (24 caracteres).
create or replace function public.gen_token(p_bytes int default 18)
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(p_bytes), 'base64'), '='), '+/', '-_');
$$;

-- Código corto legible (sin caracteres ambiguos) para check-in y álbum QR.
create or replace function public.gen_short_code(p_len int default 8)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  result text := '';
  b bytea := extensions.gen_random_bytes(p_len);
begin
  for i in 0 .. p_len - 1 loop
    result := result || substr(alphabet, (get_byte(b, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Identidad y acceso
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id),
  role public.app_role not null default 'client',
  full_name text,
  email text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catálogo comercial (configurable desde el admin)
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  sort int not null default 0,
  whop_product_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.addons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  features_patch jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort int not null default 0,
  whop_product_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,              -- carpeta de componentes en src/invitation/templates/<code>
  name text not null,
  description text,
  event_type public.event_type not null default 'boda',
  preview_image text,
  palettes jsonb not null default '[]'::jsonb,   -- [{key, name, colors:{...}}]
  fonts jsonb not null default '[]'::jsonb,      -- [{key, heading, body}]
  default_content jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  show_on_landing boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.country_settings (
  country_code char(2) primary key,
  name text not null,
  currency char(3) not null,
  default_timezone text not null,
  phone_prefix text not null,
  privacy_notice_md text not null,
  payment_methods jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Boda
-- ---------------------------------------------------------------------------
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  event_type public.event_type not null default 'boda',
  status public.wedding_status not null default 'pagada',
  is_demo boolean not null default false,
  demo_expires_at timestamptz,
  lead_name text,
  lead_phone text,
  partner_1_name text not null,
  partner_2_name text,                    -- null en 15 años
  display_title text,                     -- "Valentina & Andrés"
  event_at timestamptz not null,
  timezone text not null,                 -- IANA, p. ej. America/Bogota
  country_code char(2) not null references public.country_settings (country_code),
  languages text[] not null default array['es'],
  default_language text not null default 'es',
  template_id uuid references public.templates (id),
  palette_key text,
  font_key text,
  content jsonb not null default '{}'::jsonb,     -- { "es": {...}, "en": {...} }
  plan_id uuid references public.plans (id),
  feature_overrides jsonb not null default '{}'::jsonb,
  features jsonb not null default '{}'::jsonb,    -- calculado por trigger, no editar a mano
  client_can_edit_guests boolean not null default false,
  rsvp_deadline timestamptz,
  online_until timestamptz,
  closed_at timestamptz,
  couple_contact_phone text,
  checkin_code text not null unique default public.gen_short_code(8),
  album_code text not null unique default public.gen_short_code(8),
  reminder_window jsonb not null default '{"from":"09:00","to":"20:00"}'::jsonb,
  responsible_staff_id uuid references public.profiles (id),
  created_by uuid references public.profiles (id),
  converted_from_demo_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weddings_demo_expiry check (not is_demo or demo_expires_at is not null),
  constraint weddings_default_lang check (default_language = any (languages))
);
create index weddings_status_idx on public.weddings (status);
create index weddings_event_at_idx on public.weddings (event_at);
create index weddings_country_idx on public.weddings (country_code);
create index weddings_responsible_idx on public.weddings (responsible_staff_id);

-- Secretos operativos separados para que la pareja no pueda leerlos.
create table public.wedding_secrets (
  wedding_id uuid primary key references public.weddings (id) on delete cascade,
  checkin_pin_hash text,                  -- crypt(pin, gen_salt('bf'))
  updated_at timestamptz not null default now()
);

create table public.wedding_members (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role public.member_role not null,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (wedding_id, user_id)
);
create index wedding_members_user_idx on public.wedding_members (user_id);

create table public.wedding_addons (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  addon_id uuid not null references public.addons (id),
  price_usd_snapshot numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  primary key (wedding_id, addon_id)
);

create table public.wedding_payments (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  provider public.payment_provider not null default 'whop',
  external_id text,                       -- id de pago/membresía en Whop
  amount_usd numeric(10, 2) not null,
  amount_local numeric(14, 2),
  currency char(3),
  method text,
  reference text,
  status public.payment_status not null default 'pendiente',
  paid_at timestamptz,
  notes text,
  raw jsonb,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_id)
);
create index wedding_payments_wedding_idx on public.wedding_payments (wedding_id);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind public.venue_kind not null,
  name text not null,
  address text,
  lat double precision,
  lng double precision,
  maps_url text,
  waze_url text,
  starts_at timestamptz,
  notes text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index venues_wedding_idx on public.venues (wedding_id);

-- ---------------------------------------------------------------------------
-- Invitados
-- ---------------------------------------------------------------------------
create table public.seating_tables (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null,
  capacity int check (capacity is null or capacity > 0),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (wedding_id, name)
);

create table public.guest_groups (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  token text not null unique default public.gen_token(18),
  pass_code text not null unique default public.gen_token(18),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  email text,
  seats_allocated int not null check (seats_allocated between 1 and 50),
  tags text[] not null default '{}',
  table_id uuid references public.seating_tables (id) on delete set null,
  language text,
  timezone text,                          -- opcional: zona del invitado (acordada en la reunión)
  internal_notes text,
  opted_out_at timestamptz,
  invitation_sent_at timestamptz,
  first_opened_at timestamptz,
  source public.guest_source not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guest_groups_wedding_idx on public.guest_groups (wedding_id);
create index guest_groups_phone_idx on public.guest_groups (wedding_id, phone_e164);
create index guest_groups_tags_idx on public.guest_groups using gin (tags);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.guest_groups (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  full_name text check (full_name is null or length(full_name) <= 120),
  is_primary boolean not null default false,
  is_child boolean not null default false,
  attending boolean,
  menu_choice text check (menu_choice is null or length(menu_choice) <= 60),
  allergies text check (allergies is null or length(allergies) <= 300),
  source public.guest_source not null default 'manual',
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guests_group_idx on public.guests (group_id);
create index guests_wedding_idx on public.guests (wedding_id);

create table public.rsvps (
  group_id uuid primary key references public.guest_groups (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  status public.rsvp_status not null default 'pendiente',
  attending_count int not null default 0 check (attending_count >= 0),
  message_to_couple text check (message_to_couple is null or length(message_to_couple) <= 1000),
  message_hidden boolean not null default false,
  responded_at timestamptz,
  response_count int not null default 0,
  updated_at timestamptz not null default now(),
  constraint rsvps_count_status check (
    (status = 'confirmado' and attending_count >= 1)
    or (status <> 'confirmado' and attending_count = 0)
  )
);
create index rsvps_wedding_status_idx on public.rsvps (wedding_id, status);

create table public.rsvp_history (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.guest_groups (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  snapshot jsonb not null,
  actor_type text not null,               -- guest | user | system
  actor_id uuid,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index rsvp_history_group_idx on public.rsvp_history (group_id, created_at desc);

create table public.invitation_views (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.guest_groups (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  device text,
  country text,
  viewed_at timestamptz not null default now()
);
create index invitation_views_wedding_idx on public.invitation_views (wedding_id, viewed_at desc);

-- ---------------------------------------------------------------------------
-- Mensajería (WhatsApp)
-- ---------------------------------------------------------------------------
create table public.wa_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,                     -- nombre aprobado en Meta
  language text not null default 'es',
  purpose public.wa_template_purpose not null,
  body_preview text not null,
  variables jsonb not null default '[]'::jsonb,
  header_image boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, language)
);

create table public.send_batches (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  template_id uuid references public.wa_templates (id),
  channel public.message_channel not null default 'whatsapp_api',
  filter jsonb not null default '{}'::jsonb,
  scheduled_for timestamptz,
  status public.job_status not null default 'programado',
  totals jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index send_batches_wedding_idx on public.send_batches (wedding_id);

create table public.reminder_rules (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  days_before_deadline int not null check (days_before_deadline between 0 and 120),
  template_id uuid references public.wa_templates (id),
  max_attempts int not null default 1 check (max_attempts between 1 and 5),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (wedding_id, days_before_deadline)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  group_id uuid references public.guest_groups (id) on delete set null,
  direction public.message_direction not null,
  channel public.message_channel not null default 'whatsapp_api',
  status public.message_status not null default 'en_cola',
  phone_e164 text,
  wa_message_id text unique,
  template_id uuid references public.wa_templates (id),
  batch_id uuid references public.send_batches (id) on delete set null,
  reminder_job_id uuid,                   -- FK añadida abajo
  body text,
  payload jsonb,
  error_code text,
  error_detail text,
  scheduled_for timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index messages_wedding_idx on public.messages (wedding_id, created_at desc);
create index messages_group_idx on public.messages (group_id, created_at desc);

create table public.reminder_jobs (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null references public.reminder_rules (id) on delete cascade,
  group_id uuid not null references public.guest_groups (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  run_after timestamptz not null,
  status public.job_status not null default 'programado',
  attempts int not null default 0,
  last_error text,
  message_id uuid references public.messages (id) on delete set null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rule_id, group_id)              -- nunca dos veces por la misma regla
);
create index reminder_jobs_due_idx on public.reminder_jobs (status, run_after);

alter table public.messages
  add constraint messages_reminder_job_fk
  foreign key (reminder_job_id) references public.reminder_jobs (id) on delete set null;

create table public.inbox_threads (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  group_id uuid references public.guest_groups (id) on delete set null,
  phone_e164 text not null,
  last_message_at timestamptz not null default now(),
  unread_count int not null default 0,
  assigned_to uuid references public.profiles (id),
  is_closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (wedding_id, phone_e164)
);

create table public.quick_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  wedding_id uuid references public.weddings (id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Operación
-- ---------------------------------------------------------------------------
create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  group_id uuid references public.guest_groups (id) on delete set null,
  type public.change_req_type not null,
  status public.change_req_status not null default 'abierta',
  title text not null check (length(title) between 1 and 200),
  body text check (body is null or length(body) <= 4000),
  requested_by uuid references public.profiles (id),
  assigned_to uuid references public.profiles (id),
  counts_as_design_round boolean not null default false,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index change_requests_wedding_idx on public.change_requests (wedding_id, status);

create table public.design_approvals (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  approved_by uuid not null references public.profiles (id),
  comment text,
  approved_at timestamptz not null default now()
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind public.photo_kind not null,
  storage_path text not null,
  uploaded_by_group_id uuid references public.guest_groups (id) on delete set null,
  uploader_name text,
  width int,
  height int,
  is_hidden boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index photos_wedding_idx on public.photos (wedding_id, kind);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  group_id uuid not null references public.guest_groups (id) on delete cascade,
  people_count int not null check (people_count between 1 and 50),
  device_label text,
  checked_in_at timestamptz not null default now()
);
create index checkins_wedding_idx on public.checkins (wedding_id, checked_in_at desc);
create index checkins_group_idx on public.checkins (group_id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  wedding_id uuid,
  actor_type text not null,               -- user | guest | system | webhook
  actor_id uuid,
  action text not null,                   -- insert | update | delete | <acción>
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_wedding_idx on public.audit_log (wedding_id, created_at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizations', 'profiles', 'plans', 'addons', 'templates', 'country_settings', 'weddings',
    'wedding_secrets', 'wedding_payments', 'venues', 'seating_tables', 'guest_groups', 'guests',
    'rsvps', 'wa_templates', 'send_batches', 'reminder_rules', 'messages', 'reminder_jobs',
    'inbox_threads', 'quick_replies', 'change_requests'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.tg_set_updated_at()',
      t
    );
  end loop;
end;
$$;


-- >>> 20261124000200_permissions.sql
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


-- >>> 20261124000300_guest_rpc_audit.sql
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


-- >>> 20261124000400_admin_helpers.sql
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


-- >>> 20261124000500_preview.sql
-- =============================================================================
-- 0500 · Vista previa de la invitación para el equipo (editor de contenido)
-- Refactor: el objeto "wedding" de get_invitation se arma en una sola función,
-- compartida por get_invitation (invitado) y preview_invitation (staff).
-- =============================================================================

create or replace function public.invitation_wedding_json(w public.weddings)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_template_code text;
  v_privacy text;
  v_deadline timestamptz := coalesce(w.rsvp_deadline, w.event_at);
  v_can_edit boolean := now() <= coalesce(w.rsvp_deadline, w.event_at);
begin
  select t.code into v_template_code from public.templates t where t.id = w.template_id;
  select c.privacy_notice_md into v_privacy from public.country_settings c where c.country_code = w.country_code;
  return jsonb_build_object(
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
    );
end;
$$;
revoke execute on function public.invitation_wedding_json(public.weddings) from public, anon, authenticated;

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
  v_can_edit boolean;
begin
  if p_token is null or length(p_token) not between 20 and 64 then
    return null;
  end if;

  select * into g from public.guest_groups where token = p_token;
  if not found then
    return null;
  end if;

  select * into w from public.weddings where id = g.wedding_id;
  if public.wedding_is_closed(w) then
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
  v_can_edit := now() <= coalesce(w.rsvp_deadline, w.event_at);

  return jsonb_build_object(
    'closed', false,
    'wedding', public.invitation_wedding_json(w),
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

-- Vista previa para el equipo: la invitación tal cual, con un grupo de ejemplo.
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
  if not public.is_staff_of(p_wedding_id) then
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
revoke execute on function public.preview_invitation(uuid, text) from public, anon;
grant execute on function public.preview_invitation(uuid, text) to authenticated;


-- >>> 20261124000600_import_order.sql
-- =============================================================================
-- 0600 · Orden de alta estable (importación en el orden del archivo)
-- now() es fijo dentro de una transacción: al importar 150 grupos todos quedaban con el
-- mismo created_at. Una secuencia da un orden total y estable.
-- =============================================================================
alter table public.guest_groups add column seq bigint generated by default as identity;
create index guest_groups_wedding_seq_idx on public.guest_groups (wedding_id, seq);


-- >>> 20261124000700_members_limit_fix.sql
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


-- >>> 20261124000800_couple_panel.sql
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


-- >>> 20261124000900_whatsapp.sql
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


-- >>> 20261124001000_extras.sql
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


-- >>> 20261124001100_landing.sql
-- =============================================================================
-- 1100 · Landing (fase 7): tipo de cambio aproximado por país (editable en /admin/paises)
-- =============================================================================
alter table public.country_settings add column usd_rate numeric(14, 4);

update public.country_settings set usd_rate = v.rate
from (values ('CO', 4000), ('MX', 18), ('EC', 1), ('GT', 7.7), ('CL', 950), ('PE', 3.7), ('AR', 1200), ('US', 1)) as v(code, rate)
where country_code = v.code and usd_rate is null;


-- >>> 20261124001200_custom_message.sql
-- =============================================================================
-- 1200 · Mensaje personalizado por WhatsApp
-- Plantilla con texto libre ({{2}}) y el enlace de la invitación fijo ({{3}}): así cada
-- mensaje lleva siempre el link del grupo. Debe crearse y aprobarse en Meta con el
-- mismo nombre, idioma y texto (categoría Marketing o Utility).
-- Propósito 'invitacion': al enviarse marca la invitación del grupo como enviada.
-- =============================================================================

insert into public.wa_templates (name, language, purpose, body_preview, variables)
values
  ('mensaje_personalizado', 'es', 'invitacion',
   E'Hola {{1}},\n\n{{2}}\n\nAbre tu invitación aquí: {{3}}\n\n¡Te esperamos!',
   '["nombre_grupo", "mensaje", "enlace"]')
on conflict (name, language) do nothing;


-- >>> 20261220000100_whatsapp_cloud.sql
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


-- >>> 20261222000100_whatsapp_bsuid.sql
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


-- >>> 20261222000200_whatsapp_unassigned.sql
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


-- >>> seed.sql
-- =============================================================================
-- Seed · catálogo + datos de prueba
-- Ejecutar después de las migraciones. Es idempotente para el catálogo;
-- las bodas de prueba se recrean (se borran y se vuelven a insertar).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Organización (una sola: nosotros)
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug)
values ('00000000-0000-4000-8000-000000000001', 'Invitaciones', 'principal')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Países. Textos de privacidad BASE: revisarlos con un abogado antes de producción.
-- ---------------------------------------------------------------------------
insert into public.country_settings (country_code, name, currency, default_timezone, phone_prefix, privacy_notice_md, payment_methods)
values
  ('CO', 'Colombia', 'COP', 'America/Bogota', '+57',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Tratamiento conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Puedes conocer, actualizar, rectificar o pedir la supresión de tus datos escribiendo a los anfitriones o a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "PSE", "Nequi", "Transferencia"]'),
  ('MX', 'México', 'MXN', 'America/Mexico_City', '+52',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "OXXO", "SPEI"]'),
  ('EC', 'Ecuador', 'USD', 'America/Guayaquil', '+593',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley Orgánica de Protección de Datos Personales. Puedes solicitar acceso, rectificación o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('GT', 'Guatemala', 'GTQ', 'America/Guatemala', '+502',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Puedes solicitar su corrección o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('CL', 'Chile', 'CLP', 'America/Santiago', '+56',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la legislación chilena de protección de datos personales. Puedes solicitar acceso, rectificación o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('PE', 'Perú', 'PEN', 'America/Lima', '+51',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley 29733 de Protección de Datos Personales. Puedes ejercer tus derechos escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Yape", "Transferencia"]'),
  ('AR', 'Argentina', 'ARS', 'America/Argentina/Buenos_Aires', '+54',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley 25.326 de Protección de Datos Personales. Puedes ejercer tus derechos escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('US', 'Estados Unidos', 'USD', 'America/New_York', '+1',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Puedes solicitar su corrección o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)"]')
on conflict (country_code) do update set
  name = excluded.name, currency = excluded.currency, default_timezone = excluded.default_timezone,
  phone_prefix = excluded.phone_prefix, payment_methods = excluded.payment_methods;

-- Tipo de cambio aproximado (solo para mostrar el equivalente en la landing; editable en /admin/paises)
update public.country_settings set usd_rate = v.rate
from (values ('CO', 4000), ('MX', 18), ('EC', 1), ('GT', 7.7), ('CL', 950), ('PE', 3.7), ('AR', 1200), ('US', 1)) as v(code, rate)
where country_code = v.code and usd_rate is null;

-- ---------------------------------------------------------------------------
-- Paquetes y add-ons (precios editables luego desde /admin/planes)
-- ---------------------------------------------------------------------------
insert into public.plans (code, name, description, price_usd, sort, is_featured, features)
values
  ('esencial', 'Esencial', 'Invitación personalizada y confirmaciones en tiempo real.', 75, 1, false, '{
    "named_passes": false, "qr_checkin": false, "wa_reminders": false, "menu_allergies": false,
    "export_level": "basica", "gallery": false, "save_the_date": false, "tables": false,
    "itinerary": false, "photo_album": false, "wa_inbox": false, "second_language": false,
    "vertical_video": false, "express_delivery": false, "express_round": false,
    "design_rounds": 1, "online_months": 6, "max_client_users": 2
  }'),
  ('control_total', 'Control Total', 'Pases con nombre, QR y recordatorios automáticos por WhatsApp.', 99, 2, true, '{
    "named_passes": true, "qr_checkin": true, "wa_reminders": true, "menu_allergies": true,
    "export_level": "completa", "gallery": true, "save_the_date": true, "tables": false,
    "itinerary": false, "photo_album": false, "wa_inbox": false, "second_language": false,
    "vertical_video": false, "express_delivery": false, "express_round": false,
    "design_rounds": 2, "online_months": 6, "max_client_users": 2
  }'),
  ('concierge', 'Concierge', 'Todo resuelto: mesas, itinerario, álbum y respuestas por WhatsApp.', 179, 3, false, '{
    "named_passes": true, "qr_checkin": true, "wa_reminders": true, "menu_allergies": true,
    "export_level": "completa", "gallery": true, "save_the_date": true, "tables": true,
    "itinerary": true, "photo_album": true, "wa_inbox": true, "second_language": true,
    "vertical_video": false, "express_delivery": false, "express_round": true,
    "design_rounds": 2, "online_months": 12, "max_client_users": 2
  }')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, features = excluded.features,
  sort = excluded.sort, is_featured = excluded.is_featured;

insert into public.addons (code, name, description, price_usd, sort, features_patch)
values
  ('express', 'Entrega express 24–48 h', 'Tu invitación lista en 24 a 48 horas.', 15, 1, '{"express_delivery": true}'),
  ('album_qr', 'Álbum QR de fotos', 'Tus invitados suben sus fotos escaneando un QR.', 19, 2, '{"photo_album": true}'),
  ('save_the_date', 'Save the date animado', 'Un adelanto animado para compartir antes de la invitación.', 15, 3, '{"save_the_date": true}'),
  ('segundo_idioma', 'Segundo idioma', 'Tu invitación también en otro idioma.', 15, 4, '{"second_language": true}'),
  ('video_vertical', 'Video vertical para estados', 'Video vertical listo para estados e historias.', 25, 5, '{"vertical_video": true}')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, features_patch = excluded.features_patch, sort = excluded.sort;

-- ---------------------------------------------------------------------------
-- Plantillas: 6 de boda + 2 de 15 años. Se activan a medida que se programan.
-- ---------------------------------------------------------------------------
insert into public.templates (code, name, description, event_type, sort, show_on_landing, is_active, palettes, fonts)
values
  ('sobre-marfil', 'Marfil', 'Sobre lacrado, papel de algodón y caligrafía clásica.', 'boda', 1, true, true,
   '[{"key":"marfil","name":"Marfil y oro","colors":{"bg":"#F7F2EA","ink":"#2E2A24","accent":"#B08D57","muted":"#8C8273"}},
     {"key":"salvia","name":"Salvia","colors":{"bg":"#F3F4EE","ink":"#29312A","accent":"#7D8F72","muted":"#7F877C"}}]',
   '[{"key":"clasica","heading":"Cormorant Garamond","body":"Inter"}]'),
  ('jardin-botanico', 'Jardín', 'Ilustraciones botánicas en acuarela y tonos frescos.', 'boda', 2, true, true,
   '[{"key":"eucalipto","name":"Eucalipto","colors":{"bg":"#F4F6F1","ink":"#23302A","accent":"#5E7F68","muted":"#7C8B80"}},
     {"key":"rosa","name":"Rosa empolvado","colors":{"bg":"#FAF3F1","ink":"#3A2A2A","accent":"#C08A86","muted":"#8F7C7A"}}]',
   '[{"key":"botanica","heading":"Playfair Display","body":"Inter"}]'),
  ('noche-dorada', 'Noche Dorada', 'Fondo profundo, detalles dorados y gala de noche.', 'boda', 3, true, true,
   '[{"key":"azul-noche","name":"Azul noche","colors":{"bg":"#141B2D","ink":"#F3EEE4","accent":"#C9A45C","muted":"#A9A08F"}}]',
   '[{"key":"gala","heading":"Bodoni Moda","body":"Inter"}]'),
  ('terracota', 'Terracota', 'Cálida y mediterránea, para bodas en hacienda o campo.', 'boda', 4, true, true,
   '[{"key":"terracota","name":"Terracota","colors":{"bg":"#F6EFE7","ink":"#3B2A22","accent":"#B5643C","muted":"#8E7666"}}]',
   '[{"key":"hacienda","heading":"Cormorant","body":"Inter"}]'),
  ('mediterraneo', 'Mediterráneo', 'Azul y blanco, ideal para bodas en playa.', 'boda', 5, true, true,
   '[{"key":"egeo","name":"Egeo","colors":{"bg":"#F5F8FA","ink":"#1F2D3D","accent":"#2F6E9E","muted":"#6F8193"}}]',
   '[{"key":"costa","heading":"Libre Caslon Display","body":"Inter"}]'),
  ('editorial-minimal', 'Editorial', 'Minimalista tipo revista, mucho blanco y tipografía protagonista.', 'boda', 6, true, true,
   '[{"key":"blanco","name":"Blanco y negro","colors":{"bg":"#FFFFFF","ink":"#111111","accent":"#111111","muted":"#777777"}}]',
   '[{"key":"editorial","heading":"Fraunces","body":"Inter"}]'),
  ('aurora', 'Aurora', 'Brillos suaves y tonos rosados para unos 15 años.', 'quince', 7, false, false,
   '[{"key":"aurora","name":"Aurora","colors":{"bg":"#FBF1F4","ink":"#3A2433","accent":"#C76B98","muted":"#94798A"}}]',
   '[{"key":"aurora","heading":"Playfair Display","body":"Inter"}]'),
  ('gala-plata', 'Gala Plata', 'Plata y azul hielo para unos 15 años de gala.', 'quince', 8, false, false,
   '[{"key":"plata","name":"Plata","colors":{"bg":"#F2F4F7","ink":"#1D2433","accent":"#8A97AD","muted":"#7B8494"}}]',
   '[{"key":"gala","heading":"Bodoni Moda","body":"Inter"}]')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, palettes = excluded.palettes,
  fonts = excluded.fonts, sort = excluded.sort, show_on_landing = excluded.show_on_landing,
  is_active = public.templates.is_active or excluded.is_active;

-- ---------------------------------------------------------------------------
-- Plantillas de WhatsApp (los nombres deben coincidir con los aprobados en Meta)
-- ---------------------------------------------------------------------------
insert into public.wa_templates (name, language, purpose, body_preview, variables, button_variable)
values
  ('invitacion_boda', 'es', 'invitacion',
   'Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda el {{3}}. En tu invitación encontrarás todos los detalles y podrás confirmar tu asistencia.',
   '["nombre_grupo", "pareja", "fecha_boda"]', 'ruta_invitacion'),
  ('recordatorio_rsvp', 'es', 'recordatorio',
   'Hola {{1}}, {{2}} esperan tu respuesta antes del {{3}}. Confirma aquí: {{4}}',
   '["nombre_grupo", "pareja", "fecha_limite", "enlace"]', null),
  ('mensaje_personalizado', 'es', 'invitacion',
   E'Hola {{1}},\n\n{{2}}\n\nAbre tu invitación aquí: {{3}}\n\n¡Te esperamos!',
   '["nombre_grupo", "mensaje", "enlace"]', null)
on conflict (name, language) do nothing;

-- =============================================================================
-- Bodas de prueba (se recrean)
-- =============================================================================
delete from public.weddings where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);

-- ---------------------------------------------------------------------------
-- Boda A · Valentina & Andrés (Colombia, Control Total, enviada, 40 grupos)
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, partner_1_name, partner_2_name, display_title,
  event_at, timezone, country_code, template_id, palette_key, font_key, plan_id,
  rsvp_deadline, online_until, couple_contact_phone, content
)
values (
  '11111111-1111-4111-8111-111111111111', 'valentina-y-andres', 'boda', 'enviada',
  'Valentina', 'Andrés', 'Valentina & Andrés',
  '2027-04-24 21:00:00+00', 'America/Bogota', 'CO',
  (select id from public.templates where code = 'sobre-marfil'), 'marfil', 'clasica',
  (select id from public.plans where code = 'control_total'),
  '2027-04-01 04:59:00+00', '2027-10-24 00:00:00+00', '+573005550000',
  '{
    "es": {
      "hero": { "kicker": "Nos casamos", "title": "Valentina & Andrés", "subtitle": "Y queremos que estés con nosotros", "photo": "/demo/parejas/tuxedo.jpg" },
      "story": { "title": "Nuestra historia", "body": "Nos conocimos en un café de Usaquén un martes cualquiera. Siete años, dos mudanzas y un perro después, decidimos que queríamos celebrar con las personas que más queremos.", "photo": "/demo/parejas/gris.jpg" },
      "dress_code": { "title": "Código de vestimenta", "body": "Formal. Evita el blanco, por favor." },
      "gifts": {
        "title": "Mesa de regalos",
        "body": "Tu presencia es nuestro mejor regalo. Si deseas tener un detalle con nosotros:",
        "links": [{ "label": "Lista en Falabella", "url": "https://www.falabella.com.co" }],
        "bank": { "bank": "Bancolombia", "account_type": "Ahorros", "number": "000-000000-00", "holder": "Valentina Ríos" }
      },
      "faq": [
        { "q": "¿Puedo llevar a mis hijos?", "a": "Amamos a los niños, pero esta será una celebración solo para adultos, salvo los cupos indicados en tu invitación." },
        { "q": "¿Hay parqueadero?", "a": "Sí, la hacienda tiene parqueadero sin costo." }
      ],
      "menu_options": ["Res", "Pescado", "Vegetariano", "Infantil"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    }
  }'
);

insert into public.venues (wedding_id, kind, name, address, lat, lng, maps_url, waze_url, starts_at, sort)
values
  ('11111111-1111-4111-8111-111111111111', 'ceremonia', 'Parroquia Santa Bárbara de Usaquén',
   'Cra. 6a #119b-52, Bogotá', 4.6946, -74.0306,
   'https://maps.google.com/?q=4.6946,-74.0306', 'https://waze.com/ul?ll=4.6946,-74.0306&navigate=yes',
   '2027-04-24 21:00:00+00', 1),
  ('11111111-1111-4111-8111-111111111111', 'recepcion', 'Hacienda Los Arrayanes',
   'Km 3 vía Chía–Cajicá', 4.8771, -74.0371,
   'https://maps.google.com/?q=4.8771,-74.0371', 'https://waze.com/ul?ll=4.8771,-74.0371&navigate=yes',
   '2027-04-24 23:00:00+00', 2);

insert into public.reminder_rules (wedding_id, days_before_deadline, template_id, max_attempts)
values
  ('11111111-1111-4111-8111-111111111111', 7, (select id from public.wa_templates where name = 'recordatorio_rsvp'), 1),
  ('11111111-1111-4111-8111-111111111111', 3, (select id from public.wa_templates where name = 'recordatorio_rsvp'), 1);

-- 40 grupos: (orden, nombre, cupos, etiquetas, estado, personas, menús, alergia, mensaje, abierta)
do $$
declare
  wid constant uuid := '11111111-1111-4111-8111-111111111111';
  rec record;
  gid uuid;
  i int;
  tpl uuid := (select id from public.wa_templates where name = 'invitacion_boda');
begin
  perform set_config('app.actor_type', 'system', true);

  for rec in
    select * from (values
      ( 1, 'Familia Ríos Martínez',     4, array['novia','familia'],  'confirmado', array['Jorge Ríos','Claudia Martínez','Sara Ríos','Tomás Ríos'], array['Res','Pescado','Vegetariano','Infantil'], 'Tomás: maní', '¡Los amamos! Qué emoción verlos casarse.', true),
      ( 2, 'Familia Gómez Duarte',      4, array['novio','familia'],  'confirmado', array['Hernán Gómez','Lucía Duarte','Felipe Gómez'], array['Res','Res','Pescado'], null, 'Felicidades, hijo. Estamos orgullosos.', true),
      ( 3, 'Abuela Teresa',             1, array['novia','familia'],  'confirmado', array['Teresa Martínez'], array['Pescado'], 'Lactosa', 'Mis niños hermosos, Dios los bendiga.', true),
      ( 4, 'Tíos Carlos y Marta',       2, array['novia','familia'],  'confirmado', array['Carlos Ríos','Marta Lozano'], array['Res','Vegetariano'], null, null, true),
      ( 5, 'Familia Pérez',             4, array['novio','familia'],  'pendiente',  null, null, null, null, true),
      ( 6, 'Familia Restrepo',          3, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      ( 7, 'Daniela Castro',            2, array['novia','amigos'],   'confirmado', array['Daniela Castro','Juan Pablo Herrera'], array['Vegetariano','Res'], 'Daniela: gluten', '¡Por fin! Lloraré en la ceremonia, avisados.', true),
      ( 8, 'Camilo Vargas',             1, array['novio','amigos'],   'confirmado', array['Camilo Vargas'], array['Res'], null, 'Hermano, nos vemos en la pista.', true),
      ( 9, 'Laura y Sebastián',         2, array['novia','amigos'],   'rechazado',  null, null, null, 'Estaremos de viaje, los celebramos a la distancia.', true),
      (10, 'Mariana Ospina',            2, array['novia','trabajo'],  'pendiente',  null, null, null, null, true),
      (11, 'Equipo Diseño Valen',       5, array['novia','trabajo'],  'confirmado', array['Paula Méndez','Andrea Silva','Nicolás Ruiz','Catalina León'], array['Pescado','Vegetariano','Res','Res'], 'Andrea: mariscos', '¡Que viva el amor y la oficina!', true),
      (12, 'Familia Herrera Pinto',     4, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (13, 'Santiago Medina',           2, array['novio','amigos'],   'confirmado', array['Santiago Medina','Valeria Rojas'], array['Res','Pescado'], null, null, true),
      (14, 'Familia Londoño',           3, array['novia','familia'],  'rechazado',  null, null, null, 'Con mucho cariño, no podremos acompañarlos.', true),
      (15, 'Prima Juliana',             2, array['novia','familia'],  'confirmado', array['Juliana Ríos','Martín Acosta'], array['Vegetariano','Vegetariano'], null, '¡Prima! Estoy feliz por ustedes.', true),
      (16, 'Tío Álvaro',                1, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (17, 'Familia Cárdenas',          4, array['novio','amigos'],   'confirmado', array['Ricardo Cárdenas','Diana Mejía','Emilia Cárdenas'], array['Res','Pescado','Infantil'], 'Emilia: huevo', null, true),
      (18, 'Natalia Suárez',            1, array['novia','amigos'],   'pendiente',  null, null, null, null, true),
      (19, 'Equipo Andrés (Banco)',     4, array['novio','trabajo'],  'confirmado', array['Mauricio Torres','Esteban Gil'], array['Res','Res'], null, 'Los esperamos de vuelta del viaje con fotos.', true),
      (20, 'Familia Arango',            4, array['novia','familia'],  'pendiente',  null, null, null, null, false),
      (21, 'Gabriel y Sofía',           2, array['novio','amigos'],   'confirmado', array['Gabriel Uribe','Sofía Lara'], array['Pescado','Vegetariano'], 'Sofía: vegana', null, true),
      (22, 'Madrina Rocío',             2, array['novia','familia'],  'confirmado', array['Rocío Martínez','Ernesto Vélez'], array['Res','Pescado'], null, 'Mi ahijada linda, aquí estaré.', true),
      (23, 'Familia Quintero',          5, array['novio','familia'],  'pendiente',  null, null, null, null, true),
      (24, 'Isabel Moreno',             1, array['novia','trabajo'],  'rechazado',  null, null, null, null, false),
      (25, 'Alejandro Pardo',           2, array['novio','amigos'],   'pendiente',  null, null, null, null, false),
      (26, 'Familia Salazar',           3, array['novia','amigos'],   'confirmado', array['Óscar Salazar','Liliana Correa','Mateo Salazar'], array['Res','Res','Infantil'], null, null, true),
      (27, 'Carolina Beltrán',          2, array['novia','amigos'],   'pendiente',  null, null, null, null, true),
      (28, 'Familia Gómez Ruiz',        4, array['novio','familia'],  'confirmado', array['Alberto Gómez','Beatriz Ruiz','Simón Gómez','Lucas Gómez'], array['Res','Vegetariano','Infantil','Infantil'], null, '¡Primo, qué alegría!', true),
      (29, 'Pedro Navarro',             1, array['novio','trabajo'],  'pendiente',  null, null, null, null, false),
      (30, 'Familia Ortiz',             4, array['novia','familia'],  'pendiente',  null, null, null, null, true),
      (31, 'Andrea y Felipe',           2, array['novia','amigos'],   'confirmado', array['Andrea Lozada','Felipe Ramírez'], array['Pescado','Res'], null, null, true),
      (32, 'Familia Muñoz',             3, array['novio','amigos'],   'rechazado',  null, null, null, 'Les deseamos lo mejor.', true),
      (33, 'Profesora Elena',           1, array['novia'],            'pendiente',  null, null, null, null, false),
      (34, 'Familia Rincón',            4, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (35, 'Tatiana Rojas',             2, array['novia','trabajo'],  'confirmado', array['Tatiana Rojas','Luis Fernando Peña'], array['Vegetariano','Res'], 'Tatiana: frutos secos', 'Qué lindo verlos tan felices.', true),
      (36, 'David Hoyos',               1, array['novio','amigos'],   'pendiente',  null, null, null, null, true),
      (37, 'Familia Cortés (Miami)',    4, array['novio','familia'],  'confirmado', array['Mario Cortés','Ana Cortés','Lía Cortés'], array['Res','Pescado','Infantil'], null, 'Viajamos desde Miami, ¡no nos lo perdemos!', true),
      (38, 'Familia Echeverri',         3, array['novia','familia'],  'pendiente',  null, null, null, null, false),
      (39, 'Vecinos Clara y José',      2, array['novia'],            'rechazado',  null, null, null, null, true),
      (40, 'Manuela Franco',            2, array['novia','amigos'],   'pendiente',  null, null, null, null, false)
    ) as t(ord, display_name, seats, tags, st, people, menus, allergy, message, opened)
  loop
    insert into public.guest_groups (wedding_id, display_name, seats_allocated, tags, phone_e164, source,
                                     wa_consent_at, wa_consent_source, invitation_sent_at, first_opened_at)
    values (
      wid, rec.display_name, rec.seats, rec.tags,
      '+57300555' || lpad(rec.ord::text, 4, '0'), 'seed',
      now() - interval '11 days', 'seed', now() - interval '10 days',
      case when rec.opened then now() - interval '10 days' + (rec.ord || ' hours')::interval end
    )
    returning id into gid;

    insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, template_id,
                                 body, sent_at, delivered_at, read_at)
    values (
      wid, gid, 'saliente', 'whatsapp_api',
      case when rec.opened then 'leido'::public.message_status else 'entregado'::public.message_status end,
      '+57300555' || lpad(rec.ord::text, 4, '0'), tpl, 'Invitación inicial',
      now() - interval '10 days', now() - interval '10 days',
      case when rec.opened then now() - interval '10 days' + (rec.ord || ' hours')::interval end
    );

    if rec.opened then
      insert into public.invitation_views (group_id, wedding_id, device, viewed_at)
      values (gid, wid, 'mobile', now() - interval '10 days' + (rec.ord || ' hours')::interval);
    end if;

    if rec.st = 'confirmado' then
      for i in 1 .. array_length(rec.people, 1) loop
        insert into public.guests (group_id, wedding_id, full_name, is_primary, is_child, attending,
                                   menu_choice, allergies, source, sort)
        values (
          gid, wid, rec.people[i], i = 1, rec.menus[i] = 'Infantil', true, rec.menus[i],
          case when rec.allergy is not null and split_part(rec.allergy, ':', 1) = split_part(rec.people[i], ' ', 1)
               then trim(split_part(rec.allergy, ':', 2))
               when rec.allergy is not null and position(':' in rec.allergy) = 0 and i = 1 then rec.allergy
          end,
          'rsvp', i
        );
      end loop;
      update public.rsvps set
        status = 'confirmado', attending_count = array_length(rec.people, 1),
        message_to_couple = rec.message, responded_at = now() - interval '9 days' + (rec.ord || ' hours')::interval,
        response_count = 1
      where group_id = gid;
    elsif rec.st = 'rechazado' then
      update public.rsvps set
        status = 'rechazado', attending_count = 0, message_to_couple = rec.message,
        responded_at = now() - interval '9 days' + (rec.ord || ' hours')::interval, response_count = 1
      where group_id = gid;
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Boda B · Mariana & Diego (México, Concierge, en diseño, 10 grupos, con mesas)
-- Sirve para probar el aislamiento entre bodas.
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, partner_1_name, partner_2_name, display_title,
  event_at, timezone, country_code, template_id, palette_key, font_key, plan_id,
  rsvp_deadline, online_until, content, languages
)
values (
  '22222222-2222-4222-8222-222222222222', 'mariana-y-diego', 'boda', 'en_diseno',
  'Mariana', 'Diego', 'Mariana & Diego',
  '2027-06-12 23:00:00+00', 'America/Mexico_City', 'MX',
  (select id from public.templates where code = 'jardin-botanico'), 'eucalipto', 'botanica',
  (select id from public.plans where code = 'concierge'),
  '2027-05-20 05:59:00+00', '2028-06-12 00:00:00+00',
  '{
    "es": {
      "hero": { "kicker": "¡Nos casamos!", "title": "Mariana & Diego", "subtitle": "Entre bugambilias y jacarandas, queremos celebrarlo contigo.", "photo": "/demo/parejas/beso.jpg" },
      "story": { "title": "Cómo empezó todo", "body": "Diego llegó tarde a una clase de cerámica en Coyoacán y le tocó compartir torno con Mariana. La pieza salió chueca; lo demás, perfecto." },
      "dress_code": { "title": "Código de vestimenta", "body": "Formal de jardín. Te sugerimos tacón ancho: habrá pasto." },
      "itinerary": [
        { "time": "5:00 p. m.", "title": "Ceremonia", "description": "En la capilla de la hacienda" },
        { "time": "6:00 p. m.", "title": "Cóctel", "description": "Mezcal, aguas frescas y música en vivo" },
        { "time": "7:30 p. m.", "title": "Cena" },
        { "time": "9:00 p. m.", "title": "¡A bailar!" },
        { "time": "1:00 a. m.", "title": "Tornafiesta" }
      ],
      "gifts": {
        "title": "Mesa de regalos",
        "body": "Lo más importante es que estés con nosotros. Si quieres consentirnos:",
        "links": [{ "label": "Liverpool", "url": "https://mesaderegalos.liverpool.com.mx" }, { "label": "Amazon", "url": "https://www.amazon.com.mx" }],
        "bank": { "bank": "BBVA", "account_type": "CLABE", "number": "012180000000000000", "holder": "Mariana Treviño" }
      },
      "faq": [
        { "q": "¿Hay hospedaje cerca?", "a": "Sí, tenemos tarifa preferencial en Hotel Casa Tepoz. Menciona nuestra boda al reservar." },
        { "q": "¿Habrá transporte?", "a": "Saldrá un autobús desde el Ángel de la Independencia a las 2:30 p. m." }
      ],
      "menu_options": ["Filete", "Salmón", "Vegetariano"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    },
    "en": {
      "hero": { "kicker": "We''re getting married!", "title": "Mariana & Diego", "subtitle": "Among bougainvillea and jacarandas, we want to celebrate with you.", "photo": "/demo/parejas/beso.jpg" },
      "story": { "title": "How it all began", "body": "Diego showed up late to a pottery class in Coyoacán and had to share a wheel with Mariana. The bowl came out crooked; everything else was perfect." },
      "dress_code": { "title": "Dress code", "body": "Garden formal. Block heels recommended: there will be grass." },
      "itinerary": [
        { "time": "5:00 p.m.", "title": "Ceremony", "description": "At the hacienda chapel" },
        { "time": "6:00 p.m.", "title": "Cocktails", "description": "Mezcal, aguas frescas and live music" },
        { "time": "7:30 p.m.", "title": "Dinner" },
        { "time": "9:00 p.m.", "title": "Let''s dance!" }
      ],
      "gifts": { "title": "Gift registry", "body": "Your presence is the greatest gift. If you''d like to spoil us:", "links": [{ "label": "Liverpool", "url": "https://mesaderegalos.liverpool.com.mx" }] },
      "faq": [{ "q": "Is there lodging nearby?", "a": "Yes, Hotel Casa Tepoz has a special rate. Mention our wedding when booking." }],
      "menu_options": ["Steak", "Salmon", "Vegetarian"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Demo track" }
    }
  }',
  array['es', 'en']
);

insert into public.venues (wedding_id, kind, name, address, lat, lng, maps_url, waze_url, starts_at, sort)
values
  ('22222222-2222-4222-8222-222222222222', 'ceremonia', 'Capilla de la Hacienda San Gabriel',
   'Carretera Federal Cuernavaca–Tepoztlán km 8, Morelos', 18.9847, -99.0931,
   'https://maps.google.com/?q=18.9847,-99.0931', 'https://waze.com/ul?ll=18.9847,-99.0931&navigate=yes',
   '2027-06-12 23:00:00+00', 1),
  ('22222222-2222-4222-8222-222222222222', 'recepcion', 'Jardín de las Jacarandas',
   'Hacienda San Gabriel, Morelos', 18.9851, -99.0925,
   'https://maps.google.com/?q=18.9851,-99.0925', 'https://waze.com/ul?ll=18.9851,-99.0925&navigate=yes',
   '2027-06-13 00:00:00+00', 2);

insert into public.seating_tables (wedding_id, name, capacity, sort)
select '22222222-2222-4222-8222-222222222222', 'Mesa ' || n, 10, n from generate_series(1, 4) n;

insert into public.guest_groups (wedding_id, display_name, seats_allocated, tags, phone_e164, source, table_id)
select
  '22222222-2222-4222-8222-222222222222',
  (array['Familia Hernández', 'Familia López', 'Familia García', 'Ana Sofía Treviño', 'Rodrigo Salinas',
         'Familia Villarreal', 'Paola y Emilio', 'Tía Lupita', 'Familia Garza', 'Fernanda Ruiz'])[n],
  1 + (n % 4), array['novia'], '+52155555' || lpad(n::text, 5, '0'), 'seed',
  (select t.id from public.seating_tables t
   where t.wedding_id = '22222222-2222-4222-8222-222222222222' and t.sort = 1 + (n % 4))
from generate_series(1, 10) n;

-- ---------------------------------------------------------------------------
-- Boda C · Demo de venta (caduca en 7 días)
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, is_demo, demo_expires_at, lead_name,
  partner_1_name, partner_2_name, display_title, event_at, timezone, country_code,
  template_id, palette_key, font_key, plan_id, content
)
values (
  '33333333-3333-4333-8333-333333333333', 'demo-sofia-y-mateo', 'boda', 'demo', true, now() + interval '7 days',
  'Sofía (lead de Instagram)', 'Sofía', 'Mateo', 'Sofía & Mateo',
  '2027-09-18 22:00:00+00', 'America/Guayaquil', 'EC',
  (select id from public.templates where code = 'sobre-marfil'), 'salvia', 'clasica',
  (select id from public.plans where code = 'control_total'),
  '{
    "es": {
      "hero": { "kicker": "Nos casamos", "title": "Sofía & Mateo", "subtitle": "Así se vería tu invitación: con tus nombres, tu fecha y tu historia.", "photo": "/demo/parejas/campo2.jpg" },
      "story": { "body": "Aquí va la historia de ustedes. La escribimos juntos en la reunión de diseño." },
      "dress_code": { "body": "Formal" },
      "gifts": { "body": "Aquí van los enlaces a tu mesa de regalos o tus datos bancarios." },
      "menu_options": ["Carne", "Pescado", "Vegetariano"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    }
  }'
);

insert into public.venues (wedding_id, kind, name, address, maps_url, starts_at, sort)
values ('33333333-3333-4333-8333-333333333333', 'ceremonia', 'Hacienda La Danesa', 'Guayaquil, Ecuador',
        'https://maps.google.com/?q=Guayaquil', '2027-09-18 22:00:00+00', 1);

insert into public.guest_groups (wedding_id, display_name, seats_allocated, source)
values ('33333333-3333-4333-8333-333333333333', 'Familia Ejemplo', 4, 'seed');

-- ---------------------------------------------------------------------------
-- Respuestas rápidas de la bandeja (globales)
-- ---------------------------------------------------------------------------
insert into public.quick_replies (organization_id, title, body)
select '00000000-0000-4000-8000-000000000001', v.title, v.body
from (values
  ('Gracias', '¡Gracias por escribirnos! Se lo contamos a los novios de inmediato.'),
  ('Acompañantes', 'Tu invitación indica los lugares reservados para ti. Si necesitas un cambio, cuéntanos y lo consultamos con los novios.'),
  ('Cómo confirmar', 'Para confirmar, abre el enlace de tu invitación y toca «¿Nos acompañas?». ¡Es muy rápido!')
) as v(title, body)
where not exists (select 1 from public.quick_replies q where q.title = v.title and q.wedding_id is null);
