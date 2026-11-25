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
