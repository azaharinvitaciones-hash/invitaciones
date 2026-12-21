import { randomUUID } from "node:crypto";
import { pgArray, pgJson, type Tx } from "@/lib/db";
import { zonedToUtc } from "@/lib/tz";
import { slugify, splitCoupleNames, weddingSlug } from "@/lib/slug";
import { parseCountry, toE164 } from "@/lib/phone";
import type { CountryCode } from "libphonenumber-js";
import type { NormalizedGroup } from "@/lib/import/validate";
import { defaultContent } from "./default-content";
import type { CreateDemoInput, CreateWeddingInput, GuestGroupInput, SaveContentInput, VenueInput, WeddingStatus } from "./schemas";

/**
 * Operaciones de bodas. Reciben una transacción que YA corre como el usuario (withUser):
 * la RLS decide qué puede ver y escribir. Ver src/lib/db.
 */

// ---------------------------------------------------------------------------
// Listado y detalle
// ---------------------------------------------------------------------------
export type WeddingFilters = {
  q?: string;
  status?: string;
  plan?: string;
  country?: string;
  from?: string; // YYYY-MM
  to?: string; // YYYY-MM
  responsible?: string;
  demos?: "solo" | "excluir";
};

export type WeddingListRow = {
  id: string;
  slug: string;
  title: string;
  status: WeddingStatus;
  is_demo: boolean;
  event_at: Date;
  timezone: string;
  country_code: string;
  plan_name: string | null;
  responsible_name: string | null;
  groups: number;
  seats: number;
  people_confirmed: number;
  pending_groups: number;
  demo_expires_at: Date | null;
};

export async function listWeddings(tx: Tx, f: WeddingFilters = {}): Promise<WeddingListRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (f.q) where.push(`(w.display_title ilike ${p(`%${f.q}%`)} or w.slug ilike ${p(`%${slugify(f.q)}%`)} or w.partner_1_name ilike ${p(`%${f.q}%`)} or w.partner_2_name ilike ${p(`%${f.q}%`)})`);
  if (f.status) where.push(`w.status = ${p(f.status)}::public.wedding_status`);
  if (f.plan) where.push(`pl.code = ${p(f.plan)}`);
  if (f.country) where.push(`w.country_code = ${p(f.country)}`);
  if (f.from) where.push(`w.event_at >= ${p(`${f.from}-01`)}::date`);
  if (f.to) where.push(`w.event_at < (${p(`${f.to}-01`)}::date + interval '1 month')`);
  if (f.responsible) where.push(`w.responsible_staff_id = ${p(f.responsible)}`);
  if (f.demos === "solo") where.push(`w.is_demo`);
  if (f.demos === "excluir") where.push(`not w.is_demo`);

  return tx.query<WeddingListRow>(
    `select w.id, w.slug, coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as title,
            w.status, w.is_demo, w.event_at, w.timezone, w.country_code, w.demo_expires_at,
            pl.name as plan_name, pr.full_name as responsible_name,
            coalesce(s.groups, 0) as groups, coalesce(s.seats, 0) as seats,
            coalesce(s.people_confirmed, 0) as people_confirmed, coalesce(s.pending_groups, 0) as pending_groups
     from public.weddings w
     left join public.plans pl on pl.id = w.plan_id
     left join public.profiles pr on pr.id = w.responsible_staff_id
     left join public.wedding_guest_stats s on s.wedding_id = w.id
     ${where.length ? `where ${where.join(" and ")}` : ""}
     order by w.event_at asc
     limit 500`,
    params,
  );
}

export type WeddingDetail = {
  id: string;
  slug: string;
  title: string;
  display_title: string | null;
  partner_1_name: string;
  partner_2_name: string | null;
  event_type: "boda" | "quince";
  status: WeddingStatus;
  is_demo: boolean;
  demo_expires_at: Date | null;
  lead_name: string | null;
  lead_phone: string | null;
  event_at: Date;
  timezone: string;
  country_code: string;
  languages: string[];
  default_language: string;
  template_code: string | null;
  palette_key: string | null;
  content: Record<string, unknown>;
  features: Record<string, unknown>;
  plan_code: string | null;
  plan_name: string | null;
  client_can_edit_guests: boolean;
  rsvp_deadline: Date | null;
  online_until: Date | null;
  couple_contact_phone: string | null;
  responsible_staff_id: string | null;
  responsible_name: string | null;
};

export async function getWedding(tx: Tx, id: string): Promise<WeddingDetail | null> {
  const rows = await tx.query<WeddingDetail>(
    `select w.id, w.slug, coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as title,
            w.display_title, w.partner_1_name, w.partner_2_name, w.event_type, w.status, w.is_demo, w.demo_expires_at,
            w.lead_name, w.lead_phone, w.event_at, w.timezone, w.country_code, w.languages, w.default_language,
            t.code as template_code, w.palette_key, w.content, w.features, pl.code as plan_code, pl.name as plan_name,
            w.client_can_edit_guests, w.rsvp_deadline, w.online_until, w.couple_contact_phone,
            w.responsible_staff_id, pr.full_name as responsible_name
     from public.weddings w
     left join public.templates t on t.id = w.template_id
     left join public.plans pl on pl.id = w.plan_id
     left join public.profiles pr on pr.id = w.responsible_staff_id
     where w.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export type VenueRow = {
  kind: "ceremonia" | "recepcion" | "otro";
  name: string;
  address: string | null;
  maps_url: string | null;
  waze_url: string | null;
  lat: number | null;
  lng: number | null;
  starts_at: Date | null;
  notes: string | null;
};

export function listVenues(tx: Tx, weddingId: string) {
  return tx.query<VenueRow>(
    `select kind, name, address, maps_url, waze_url, lat, lng, starts_at, notes from public.venues where wedding_id = $1 order by sort, starts_at`,
    [weddingId],
  );
}

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

/** Ejecuta `fn` con el rol del dueño dentro de la MISMA transacción (operación ya autorizada). */
async function elevated<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  const [{ is_staff } = { is_staff: false }] = await tx.query<{ is_staff: boolean }>(`select public.is_staff() as is_staff`);
  if (!is_staff) throw new Error("FORBIDDEN");
  await tx.query(`reset role`);
  try {
    return await fn();
  } finally {
    await tx.query(`set local role authenticated`);
  }
}

async function uniqueSlug(tx: Tx, base: string, exclude?: string): Promise<string> {
  const [row] = await tx.query<{ slug: string }>(`select public.unique_wedding_slug($1, $2) as slug`, [base, exclude ?? null]);
  return row!.slug;
}

function wazeUrl(lat?: number | null, lng?: number | null) {
  return lat != null && lng != null ? `https://waze.com/ul?ll=${lat},${lng}&navigate=yes` : null;
}

function mapsUrlFor(v: VenueInput) {
  if (v.mapsUrl) return v.mapsUrl;
  if (v.lat != null && v.lng != null) return `https://maps.google.com/?q=${v.lat},${v.lng}`;
  const q = [v.name, v.address].filter(Boolean).join(", ");
  return q ? `https://maps.google.com/?q=${encodeURIComponent(q)}` : null;
}

async function replaceVenues(tx: Tx, weddingId: string, venues: VenueInput[], date: string, timezone: string) {
  await tx.query(`delete from public.venues where wedding_id = $1`, [weddingId]);
  let sort = 0;
  for (const v of venues) {
    sort++;
    await tx.query(
      `insert into public.venues (wedding_id, kind, name, address, lat, lng, maps_url, waze_url, starts_at, notes, sort)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        weddingId,
        v.kind,
        v.name,
        v.address || null,
        v.lat ?? null,
        v.lng ?? null,
        mapsUrlFor(v),
        wazeUrl(v.lat, v.lng),
        v.time ? zonedToUtc(date, v.time, timezone) : null,
        v.notes || null,
        sort,
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Crear boda (asistente)
// ---------------------------------------------------------------------------
export async function createWedding(tx: Tx, input: CreateWeddingInput, actorRole: string): Promise<{ id: string; slug: string }> {
  const title = input.displayTitle || [input.partner1, input.partner2].filter(Boolean).join(" & ");
  const eventAt = zonedToUtc(input.date, input.time, input.timezone);
  const deadline = zonedToUtc(input.rsvpDeadline, "23:59", input.timezone);
  const slug = await uniqueSlug(tx, input.slug, input.fromDemoId);
  const phone = input.coupleContactPhone ? toE164(input.coupleContactPhone, input.countryCode as CountryCode) : null;

  const [tpl] = await tx.query<{ id: string; default_content: Record<string, unknown> }>(
    `select id, default_content from public.templates where code = $1`,
    [input.templateCode],
  );
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  const [plan] = await tx.query<{ id: string }>(`select id from public.plans where code = $1`, [input.planCode]);
  if (!plan) throw new Error("PLAN_NOT_FOUND");

  const content: Record<string, unknown> = {};
  for (const lang of input.languages) {
    content[lang] = { ...tpl.default_content, ...defaultContent({ eventType: input.eventType, title, dressCode: input.dressCode }) };
  }

  // Campos comunes a crear y a convertir una demo ($1…$14)
  const common = [
    slug,
    input.eventType,
    input.partner1,
    input.partner2 || null,
    title,
    eventAt,
    input.timezone,
    input.countryCode,
    pgArray(input.languages),
    input.languages[0],
    tpl.id,
    input.paletteKey,
    deadline,
    phone && phone.ok ? phone.e164 : null,
  ];

  let id: string;
  if (input.fromDemoId) {
    // Convertir una demo: se reutiliza la fila (sin recapturar), se quitan los grupos de ejemplo.
    await tx.query(`delete from public.guest_groups where wedding_id = $1`, [input.fromDemoId]);
    const rows = await tx.query<{ id: string }>(
      `update public.weddings set
         slug = $1, event_type = $2, partner_1_name = $3, partner_2_name = $4, display_title = $5, event_at = $6,
         timezone = $7, country_code = $8, languages = $9::text[], default_language = $10, template_id = $11, palette_key = $12,
         rsvp_deadline = $13, couple_contact_phone = $14,
         is_demo = false, demo_expires_at = null, status = 'pagada', converted_from_demo_at = now()
       where id = $15 and is_demo
       returning id`,
      [...common, input.fromDemoId],
    );
    if (!rows[0]) throw new Error("DEMO_NOT_FOUND");
    id = rows[0].id;
    // El paquete solo lo cambia el super admin (guarda en SQL); aquí es parte de una operación ya autorizada.
    await elevated(tx, () => tx.query(`update public.weddings set plan_id = $1 where id = $2`, [plan.id, id]));
  } else {
    // El id se genera aquí: un INSERT … RETURNING no pasaría la política de lectura (que consulta la propia tabla).
    id = randomUUID();
    await tx.query(
      `insert into public.weddings (slug, event_type, partner_1_name, partner_2_name, display_title, event_at, timezone,
         country_code, languages, default_language, template_id, palette_key, rsvp_deadline, couple_contact_phone,
         plan_id, content, status, id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[], $10, $11, $12, $13, $14, $15, $16::jsonb, 'pagada', $17)`,
      [...common, plan.id, pgJson(content), id],
    );
  }

  await replaceVenues(tx, id, input.venues, input.date, input.timezone);

  if (input.addonCodes.length) {
    await elevated(tx, () =>
      tx.query(
        `insert into public.wedding_addons (wedding_id, addon_id, price_usd_snapshot)
         select $1, a.id, a.price_usd from public.addons a where a.code = any($2::text[])
         on conflict do nothing`,
        [id, pgArray(input.addonCodes)],
      ),
    );
  }

  // Tiempo en línea según el paquete (features ya calculadas por trigger).
  await tx.query(
    `update public.weddings
     set online_until = event_at + make_interval(months => coalesce((features->>'online_months')::int, 6))
     where id = $1`,
    [id],
  );

  if (input.payment && actorRole === "super_admin") {
    await tx.query(
      `insert into public.wedding_payments (wedding_id, provider, reference, amount_usd, status, paid_at, created_by)
       values ($1, $2::public.payment_provider, $3, $4, $5::public.payment_status, case when $5::text in ('pagado', 'parcial') then now() end, auth.uid())`,
      [id, input.payment.provider, input.payment.reference || null, input.payment.amountUsd ?? 0, input.payment.status],
    );
  }

  return { id, slug };
}

// ---------------------------------------------------------------------------
// Demo de venta (3 campos)
// ---------------------------------------------------------------------------
export async function createDemo(tx: Tx, input: CreateDemoInput): Promise<{ id: string; token: string; title: string }> {
  const [p1, p2] = splitCoupleNames(input.names);
  const title = p2 ? `${p1} & ${p2}` : p1;
  const [country] = await tx.query<{ default_timezone: string }>(
    `select default_timezone from public.country_settings where country_code = $1`,
    [input.countryCode],
  );
  const timezone = country?.default_timezone ?? "America/Bogota";
  const eventAt = zonedToUtc(input.date, "16:00", timezone);
  const slug = await uniqueSlug(tx, `demo-${weddingSlug(p1, p2)}`);
  const [tpl] = await tx.query<{ id: string; event_type: "boda" | "quince"; palettes: { key: string }[]; default_content: object }>(
    `select id, event_type, palettes, default_content from public.templates where code = $1`,
    [input.templateCode],
  );
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  const eventType = p2 ? "boda" : tpl.event_type;
  const content = { es: { ...tpl.default_content, ...defaultContent({ eventType, title, isDemo: true }) } };

  const w = { id: randomUUID() };
  await tx.query(
    `insert into public.weddings (slug, event_type, status, is_demo, demo_expires_at, lead_name, lead_phone,
       partner_1_name, partner_2_name, display_title, event_at, timezone, country_code, template_id, palette_key,
       plan_id, content, rsvp_deadline, id)
     values ($1, $2, 'demo', true, now() + interval '7 days', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
       (select id from public.plans where code = 'control_total'), $13::jsonb, $8::timestamptz - interval '21 days', $14)`,
    [
      slug,
      eventType,
      input.leadName || null,
      input.leadPhone || null,
      p1,
      p2,
      title,
      eventAt,
      timezone,
      input.countryCode,
      tpl.id,
      tpl.palettes[0]?.key ?? null,
      pgJson(content),
      w.id,
    ],
  );
  await replaceVenues(
    tx,
    w.id,
    [
      { kind: "ceremonia", name: "Lugar de la ceremonia", address: "Dirección de la ceremonia", mapsUrl: "", time: "16:00", notes: "" },
      { kind: "recepcion", name: "Lugar de la recepción", address: "Dirección de la recepción", mapsUrl: "", time: "18:00", notes: "" },
    ],
    input.date,
    timezone,
  );
  const [g] = await tx.query<{ token: string }>(
    `insert into public.guest_groups (wedding_id, display_name, seats_allocated, source) values ($1, 'Familia Ejemplo', 4, 'manual') returning token`,
    [w.id],
  );
  return { id: w.id, token: g!.token, title };
}

export async function demoToken(tx: Tx, weddingId: string): Promise<string | null> {
  const [row] = await tx.query<{ token: string }>(
    `select token from public.guest_groups where wedding_id = $1 order by created_at limit 1`,
    [weddingId],
  );
  return row?.token ?? null;
}

// ---------------------------------------------------------------------------
// Estado y contenido
// ---------------------------------------------------------------------------
export async function setStatus(tx: Tx, weddingId: string, status: WeddingStatus): Promise<void> {
  const rows = await tx.query(`update public.weddings set status = $2::public.wedding_status where id = $1 returning id`, [weddingId, status]);
  if (!rows.length) throw new Error("FORBIDDEN");
}

export async function saveContent(tx: Tx, weddingId: string, input: SaveContentInput): Promise<void> {
  const [w] = await tx.query<{ timezone: string; country_code: string }>(
    `select timezone, country_code from public.weddings where id = $1`,
    [weddingId],
  );
  if (!w) throw new Error("FORBIDDEN");
  const eventAt = zonedToUtc(input.dateTime.date, input.dateTime.time, w.timezone);
  const deadline = zonedToUtc(input.rsvpDeadline, "23:59", w.timezone);
  const phone = input.coupleContactPhone ? toE164(input.coupleContactPhone, w.country_code as CountryCode) : null;
  const rows = await tx.query(
    `update public.weddings set
       content = jsonb_set(content, array[$2::text], $3::jsonb, true),
       template_id = (select id from public.templates where code = $4),
       palette_key = $5,
       event_at = $6,
       rsvp_deadline = $7,
       couple_contact_phone = $8
     where id = $1
     returning id`,
    [weddingId, input.language, JSON.stringify(input.content), input.templateCode, input.paletteKey, eventAt, deadline, phone?.ok ? phone.e164 : null],
  );
  if (!rows.length) throw new Error("FORBIDDEN");
  await replaceVenues(tx, weddingId, input.venues, input.dateTime.date, w.timezone);
}

export type PhotoRow = { id: string; storage_path: string; kind: "galeria" | "album_invitados"; sort: number };

export function listPhotos(tx: Tx, weddingId: string, kind: "galeria" | "album_invitados" = "galeria") {
  return tx.query<PhotoRow>(
    `select id, storage_path, kind, sort from public.photos where wedding_id = $1 and kind = $2 order by sort, created_at`,
    [weddingId, kind],
  );
}

export async function addGalleryPhoto(tx: Tx, weddingId: string, path: string): Promise<PhotoRow> {
  const [row] = await tx.query<PhotoRow>(
    `insert into public.photos (wedding_id, kind, storage_path, sort)
     values ($1, 'galeria', $2, coalesce((select max(sort) + 1 from public.photos where wedding_id = $1 and kind = 'galeria'), 0))
     returning id, storage_path, kind, sort`,
    [weddingId, path],
  );
  return row!;
}

export async function deletePhoto(tx: Tx, weddingId: string, photoId: string): Promise<string | null> {
  const [row] = await tx.query<{ storage_path: string }>(
    `delete from public.photos where id = $1 and wedding_id = $2 returning storage_path`,
    [photoId, weddingId],
  );
  return row?.storage_path ?? null;
}

// ---------------------------------------------------------------------------
// Invitados
// ---------------------------------------------------------------------------
export type GuestGroupRow = {
  id: string;
  display_name: string;
  phone_e164: string | null;
  email: string | null;
  seats_allocated: number;
  tags: string[];
  language: string | null;
  internal_notes: string | null;
  token: string;
  status: "pendiente" | "confirmado" | "rechazado";
  attending_count: number;
  people: string[];
  table_name: string | null;
  invitation_sent_at: Date | null;
  first_opened_at: Date | null;
  wa_consent_at: Date | null;
  opted_out_at: Date | null;
};

export function listGroups(tx: Tx, weddingId: string) {
  return tx.query<GuestGroupRow>(
    `select g.id, g.display_name, g.phone_e164, g.email, g.seats_allocated, g.tags, g.language, g.internal_notes, g.token,
            r.status, r.attending_count, t.name as table_name, g.invitation_sent_at, g.first_opened_at,
            g.wa_consent_at, g.opted_out_at,
            coalesce((select array_agg(x.full_name order by x.sort, x.created_at) from public.guests x
                      where x.group_id = g.id and x.full_name is not null), '{}') as people
     from public.guest_groups g
     join public.rsvps r on r.group_id = g.id
     left join public.seating_tables t on t.id = g.table_id
     where g.wedding_id = $1
     order by g.seq`,
    [weddingId],
  );
}

export async function existingKeys(tx: Tx, weddingId: string, excludeId?: string) {
  const rows = await tx.query<{ phone_e164: string | null; display_name: string }>(
    `select phone_e164, display_name from public.guest_groups where wedding_id = $1 and id is distinct from $2`,
    [weddingId, excludeId ?? null],
  );
  return { phones: rows.map((r) => r.phone_e164).filter((p): p is string => Boolean(p)), names: rows.map((r) => r.display_name) };
}

export async function saveGroup(
  tx: Tx,
  weddingId: string,
  input: GuestGroupInput,
  country: CountryCode,
  opts: { keepPeople?: boolean } = {},
): Promise<string> {
  let phone: string | null = null;
  if (input.phone) {
    const r = toE164(input.phone, parseCountry(input.phoneCountry) ?? country);
    if (!r.ok) throw new Error("PHONE_INVALID");
    phone = r.e164;
    const { phones } = await existingKeys(tx, weddingId, input.id);
    if (phones.includes(phone)) throw new Error("PHONE_DUPLICATE");
  }
  const people = input.people.filter(Boolean);
  if (people.length > input.seats) throw new Error("SEATS_LESS_THAN_PEOPLE");

  let id = input.id;
  if (id) {
    const rows = await tx.query<{ id: string }>(
      `update public.guest_groups set display_name = $2, phone_e164 = $3, email = $4, seats_allocated = $5, tags = $6::text[],
         language = $7, internal_notes = $8,
         -- Un número distinto necesita un consentimiento nuevo (lo refuerza el trigger guest_groups_wa).
         wa_consent_at = case when $10::boolean is null then wa_consent_at
                              when not $10::boolean or $3::text is null then null
                              when wa_consent_at is null or phone_e164 is distinct from $3::text then clock_timestamp()
                              else wa_consent_at end,
         wa_consent_by = case when $10::boolean and (wa_consent_at is null or phone_e164 is distinct from $3::text) then auth.uid() else wa_consent_by end,
         wa_consent_source = case when $10::boolean and (wa_consent_at is null or phone_e164 is distinct from $3::text) then 'panel' else wa_consent_source end
       where id = $1 and wedding_id = $9 returning id`,
      [id, input.displayName, phone, input.email || null, input.seats, pgArray(input.tags), input.language ?? null, input.internalNotes || null, weddingId, input.waConsent ?? null],
    );
    if (!rows.length) throw new Error("FORBIDDEN");
  } else {
    const rows = await tx.query<{ id: string }>(
      `insert into public.guest_groups (wedding_id, display_name, phone_e164, email, seats_allocated, tags, language, internal_notes, source, wa_consent_at, wa_consent_by, wa_consent_source)
       values ($1, $2, $3, $4, $5, $6::text[], $7, $8, 'manual', case when $9::boolean then now() end, auth.uid(), 'panel') returning id`,
      [weddingId, input.displayName, phone, input.email || null, input.seats, pgArray(input.tags), input.language ?? null, input.internalNotes || null, input.waConsent ?? false],
    );
    id = rows[0]!.id;
  }
  // La pareja (con el interruptor) no borra personas: la RLS solo deja borrar al staff.
  if (!opts.keepPeople) await syncPeople(tx, id!, people);
  return id!;
}

/** Personas nominales cargadas por nosotros: se reemplazan las que aún no respondieron por RSVP. */
async function syncPeople(tx: Tx, groupId: string, people: string[]) {
  const existing = await tx.query<{ id: string; full_name: string | null; source: string }>(
    `select id, full_name, source from public.guests where group_id = $1 order by sort, created_at`,
    [groupId],
  );
  if (existing.some((g) => g.source === "rsvp")) return; // ya respondió: no pisamos lo que confirmó el invitado
  await tx.query(`delete from public.guests where group_id = $1`, [groupId]);
  for (const [i, name] of people.entries()) {
    // wedding_id lo fija el trigger a partir del grupo
    await tx.query(
      `insert into public.guests (group_id, wedding_id, full_name, is_primary, source, sort)
       select $1, g.wedding_id, $2, $3, 'manual', $4 from public.guest_groups g where g.id = $1`,
      [groupId, name, i === 0, i],
    );
  }
}

export async function deleteGroups(tx: Tx, weddingId: string, ids: string[]): Promise<number> {
  const rows = await tx.query(`delete from public.guest_groups where wedding_id = $1 and id = any($2::uuid[]) returning id`, [weddingId, pgArray(ids)]);
  return rows.length;
}

export async function addTagToGroups(tx: Tx, weddingId: string, ids: string[], tag: string): Promise<number> {
  const rows = await tx.query(
    `update public.guest_groups set tags = (select array_agg(distinct t) from unnest(tags || array[$3::text]) t)
     where wedding_id = $1 and id = any($2::uuid[]) returning id`,
    [weddingId, pgArray(ids), tag.trim().toLowerCase()],
  );
  return rows.length;
}

/** Inserta grupos ya validados. Crea mesas por nombre si hace falta. Todo en la transacción del llamador. */
export async function importGroups(tx: Tx, weddingId: string, groups: NormalizedGroup[], opts: { waConsent?: boolean } = {}): Promise<number> {
  const tableIds = new Map<string, string>();
  for (const name of new Set(groups.map((g) => g.table).filter((t): t is string => Boolean(t)))) {
    const [row] = await tx.query<{ id: string }>(
      `insert into public.seating_tables (wedding_id, name, sort)
       values ($1, $2, coalesce((select max(sort) + 1 from public.seating_tables where wedding_id = $1), 1))
       on conflict (wedding_id, name) do update set name = excluded.name
       returning id`,
      [weddingId, name],
    );
    tableIds.set(name, row.id);
  }
  for (const g of groups) {
    const [row] = await tx.query<{ id: string }>(
      `insert into public.guest_groups (wedding_id, display_name, phone_e164, email, seats_allocated, tags, table_id, language, internal_notes, source,
                                        wa_consent_at, wa_consent_by, wa_consent_source)
       values ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9, 'import', case when $10::boolean then now() end, auth.uid(), 'importacion') returning id`,
      [weddingId, g.display_name, g.phone_e164, g.email, g.seats_allocated, pgArray(g.tags), g.table ? tableIds.get(g.table) : null, g.language, g.internal_notes, opts.waConsent ?? false],
    );
    for (const [i, name] of g.people.entries()) {
      await tx.query(
        `insert into public.guests (group_id, wedding_id, full_name, is_primary, source, sort) values ($1, $2, $3, $4, 'import', $5)`,
        [row.id, weddingId, name, i === 0, i],
      );
    }
  }
  return groups.length;
}
