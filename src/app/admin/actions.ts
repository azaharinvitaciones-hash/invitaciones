"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { CountryCode } from "libphonenumber-js";
import { siteUrl } from "@/lib/env";
import { parseCountry } from "@/lib/phone";
import { requireStaff, requireSuperAdmin } from "@/lib/auth/session";
import { ensureClientUser } from "@/lib/auth/invite";
import { withUser } from "@/lib/db";
import { errorText, staffAction, type ActionResult } from "@/lib/admin/action";
import * as repo from "@/lib/weddings/repo";
import {
  createDemoSchema,
  createWeddingSchema,
  guestGroupInputSchema,
  saveContentSchema,
  WEDDING_STATUSES,
  type WeddingStatus,
} from "@/lib/weddings/schemas";
import { prepareUpload, removeMedia, type MediaKind, type UploadTarget } from "@/lib/media/storage";
import { parseSpreadsheet, type ParsedSheet } from "@/lib/import/parse";
import { validateRows, type ColumnMapping } from "@/lib/import/validate";

const invalid = <T,>(): ActionResult<T> => ({ ok: false, error: errorText("INVALID") });

// ---------------------------------------------------------------------------
// Bodas
// ---------------------------------------------------------------------------
export async function createWeddingAction(raw: unknown): Promise<ActionResult<{ id: string; inviteErrors: string[] }>> {
  const parsed = createWeddingSchema.safeParse(raw);
  if (!parsed.success) return invalid();
  const input = parsed.data;
  const res = await staffAction((tx, user) => repo.createWedding(tx, input, user.role));
  if (!res.ok) return res;
  const inviteErrors: string[] = [];
  for (const email of input.clientEmails) {
    const r = await inviteClientAction(res.data.id, email);
    if (!r.ok) inviteErrors.push(`${email}: ${r.error}`);
  }
  return { ok: true, data: { id: res.data.id, inviteErrors } };
}

export async function createDemoAction(raw: unknown): Promise<ActionResult<{ id: string; url: string; title: string }>> {
  const parsed = createDemoSchema.safeParse(raw);
  if (!parsed.success) return invalid();
  const res = await staffAction((tx) => repo.createDemo(tx, parsed.data));
  if (!res.ok) return res;
  refresh();
  return { ok: true, data: { id: res.data.id, title: res.data.title, url: `${siteUrl}/i/${res.data.token}` } };
}

export async function setStatusAction(weddingId: string, status: string): Promise<ActionResult> {
  if (!(WEDDING_STATUSES as readonly string[]).includes(status)) return invalid();
  const res = await staffAction(async (tx) => {
    await repo.setStatus(tx, weddingId, status as WeddingStatus);
    return null;
  });
  if (res.ok) refresh();
  return res;
}

export async function setClientCanEditAction(weddingId: string, value: boolean): Promise<ActionResult> {
  const user = await requireSuperAdmin();
  try {
    await withUser(user.id, (tx) =>
      tx.query(`update public.weddings set client_can_edit_guests = $2 where id = $1`, [weddingId, value]),
    );
    refresh();
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: errorText("FORBIDDEN") };
  }
}

export async function inviteClientAction(weddingId: string, email: string): Promise<ActionResult> {
  const user = await requireStaff();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return invalid();
  // Primero: ¿este usuario del staff gestiona la boda? (RLS)
  const can = await withUser(user.id, (tx) => tx.query<{ ok: boolean }>(`select public.is_staff_of($1) as ok`, [weddingId]));
  if (!can[0]?.ok) return { ok: false, error: errorText("FORBIDDEN") };
  try {
    const clientId = await ensureClientUser(email);
    const res = await staffAction((tx) =>
      tx.query(
        `insert into public.wedding_members (wedding_id, user_id, member_role) values ($1, $2, 'client')
         on conflict (wedding_id, user_id) do nothing`,
        [weddingId, clientId],
      ),
    );
    if (!res.ok) return res;
    refresh();
    return { ok: true, data: null };
  } catch (err) {
    console.error("[invite]", err);
    return { ok: false, error: errorText((err as Error).message) };
  }
}

export async function removeMemberAction(weddingId: string, userId: string): Promise<ActionResult> {
  const res = await staffAction((tx) =>
    tx.query(`delete from public.wedding_members where wedding_id = $1 and user_id = $2 and member_role = 'client'`, [weddingId, userId]),
  );
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

// ---------------------------------------------------------------------------
// Contenido y archivos
// ---------------------------------------------------------------------------
export async function saveContentAction(weddingId: string, raw: unknown): Promise<ActionResult> {
  const parsed = saveContentSchema.safeParse(raw);
  if (!parsed.success) return invalid();
  return staffAction(async (tx) => {
    await repo.saveContent(tx, weddingId, parsed.data);
    return null;
  });
}

export async function prepareUploadAction(weddingId: string, kind: MediaKind, contentType: string): Promise<ActionResult<UploadTarget>> {
  const user = await requireStaff();
  const can = await withUser(user.id, (tx) => tx.query<{ ok: boolean }>(`select public.is_staff_of($1) as ok`, [weddingId]));
  if (!can[0]?.ok) return { ok: false, error: errorText("FORBIDDEN") };
  try {
    return { ok: true, data: await prepareUpload(weddingId, kind, contentType) };
  } catch (err) {
    return { ok: false, error: errorText((err as Error).message) };
  }
}

export async function addGalleryPhotoAction(weddingId: string, path: string) {
  if (!path.startsWith(`${weddingId}/`)) return invalid<repo.PhotoRow>();
  return staffAction((tx) => repo.addGalleryPhoto(tx, weddingId, path));
}

export async function deletePhotoAction(weddingId: string, photoId: string): Promise<ActionResult> {
  const res = await staffAction((tx) => repo.deletePhoto(tx, weddingId, photoId));
  if (res.ok && res.data) await removeMedia(res.data);
  return res.ok ? { ok: true, data: null } : res;
}

// ---------------------------------------------------------------------------
// Invitados
// ---------------------------------------------------------------------------
async function weddingCountry(weddingId: string, userId: string): Promise<CountryCode | null> {
  const rows = await withUser(userId, (tx) =>
    tx.query<{ country_code: string }>(`select country_code from public.weddings where id = $1`, [weddingId]),
  );
  return (rows[0]?.country_code as CountryCode) ?? null;
}

export async function saveGroupAction(weddingId: string, raw: unknown): Promise<ActionResult<string>> {
  const parsed = guestGroupInputSchema.safeParse(raw);
  if (!parsed.success) return invalid();
  const user = await requireStaff();
  const country = await weddingCountry(weddingId, user.id);
  if (!country) return { ok: false, error: errorText("FORBIDDEN") };
  const res = await staffAction((tx) => repo.saveGroup(tx, weddingId, parsed.data, country));
  if (res.ok) refresh();
  return res;
}

export async function deleteGroupsAction(weddingId: string, ids: string[]): Promise<ActionResult<number>> {
  const res = await staffAction((tx) => repo.deleteGroups(tx, weddingId, ids));
  if (res.ok) refresh();
  return res;
}

export async function addTagAction(weddingId: string, ids: string[], tag: string): Promise<ActionResult<number>> {
  if (!tag.trim()) return invalid();
  const res = await staffAction((tx) => repo.addTagToGroups(tx, weddingId, ids, tag));
  if (res.ok) refresh();
  return res;
}

export async function parseImportAction(formData: FormData): Promise<ActionResult<ParsedSheet>> {
  await requireStaff();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return invalid();
  if (file.size > 10 * 1024 * 1024) return { ok: false, error: "El archivo pesa más de 10 MB." };
  try {
    return { ok: true, data: await parseSpreadsheet(file) };
  } catch (err) {
    const t = (await import("@/i18n")).getMessages().admin.import;
    return { ok: false, error: (err as Error).message === "TOO_BIG" ? t.tooBig : t.unreadable };
  }
}

/** Revalida en el servidor (nunca se confía en la validación del navegador) e importa las filas válidas. */
export async function importGroupsAction(
  weddingId: string,
  rows: string[][],
  mapping: ColumnMapping,
  opts: { country: string; waConsent: boolean },
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  if (!Array.isArray(rows) || rows.length > 5000) return invalid();
  const user = await requireStaff();
  const country = await weddingCountry(weddingId, user.id);
  if (!country) return { ok: false, error: errorText("FORBIDDEN") };
  const chosen = parseCountry(opts?.country);
  if (!chosen) return invalid();
  const res = await staffAction(async (tx) => {
    const existing = await repo.existingKeys(tx, weddingId);
    const v = validateRows(rows, mapping, { defaultCountry: chosen, existingPhones: existing.phones, existingNames: existing.names });
    const groups = v.rows.flatMap((r) => (r.data ? [r.data] : []));
    await repo.importGroups(tx, weddingId, groups, { waConsent: opts.waConsent === true });
    return { imported: groups.length, skipped: v.rows.length - groups.length };
  });
  if (res.ok) refresh();
  return res;
}

// ---------------------------------------------------------------------------
// Solicitudes de cambio (equipo)
// ---------------------------------------------------------------------------
export async function updateRequestAction(
  id: string,
  input: { status: "abierta" | "en_progreso" | "resuelta" | "rechazada"; countsAsDesignRound: boolean; resolutionNote: string; assignToMe: boolean },
): Promise<ActionResult> {
  if (!["abierta", "en_progreso", "resuelta", "rechazada"].includes(input.status)) return invalid();
  const { updateChangeRequest } = await import("@/lib/panel/repo");
  const res = await staffAction(async (tx) => {
    await updateChangeRequest(tx, id, { ...input, resolutionNote: input.resolutionNote.slice(0, 2000) });
    return null;
  });
  if (res.ok) refresh();
  return res;
}

// ---------------------------------------------------------------------------
// WhatsApp: envíos, recordatorios y bandeja
// ---------------------------------------------------------------------------
const uuidList = z.array(z.uuid()).max(2000);
const scheduledSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/).nullable();
type QueueResult = import("@/lib/whatsapp/queue").QueueResult;

/**
 * Encola con las reglas comunes a todos los envíos: modo (real o simulado), programación e idempotencia.
 * Después envía lo que quepa ahora; el resto lo sigue enviando el programador.
 */
async function sendWith(
  weddingId: string,
  scheduledLocal: string | null,
  requestId: string,
  run: (tx: import("@/lib/db").Tx, o: import("@/lib/whatsapp/queue").QueueOptions) => Promise<QueueResult>,
): Promise<ActionResult<QueueResult>> {
  if (!z.uuid().safeParse(weddingId).success || !z.uuid().safeParse(requestId).success || !scheduledSchema.safeParse(scheduledLocal).success) return invalid();
  const { sendMode } = await import("@/lib/whatsapp/config");
  const mode = sendMode();
  const res = await staffAction(async (tx) => {
    // ¿Este usuario gestiona ESTA boda? (además de la RLS)
    const [can] = await tx.query<{ ok: boolean; timezone: string | null }>(
      `select public.is_staff_of($1) as ok, (select timezone from public.weddings where id = $1) as timezone`,
      [weddingId],
    );
    if (!can?.ok || !can.timezone) throw new Error("FORBIDDEN");
    if (mode === "misconfigured") throw new Error("WHATSAPP_MISCONFIGURED");
    let scheduledFor: Date | null = null;
    if (scheduledLocal) {
      const [date, time] = scheduledLocal.split("T");
      const { zonedToUtc } = await import("@/lib/tz");
      scheduledFor = zonedToUtc(date!, time!.slice(0, 5), can.timezone);
    }
    return run(tx, { scheduledFor, simulated: mode !== "live", requestId });
  });
  if (!res.ok) return res;
  if (!scheduledLocal && res.data.queued) {
    const { dispatchQueue } = await import("@/lib/whatsapp/dispatch");
    // Ya está en la cola: si esto falla, lo retoma el programador.
    await dispatchQueue().catch((err) => console.error("[whatsapp] envío inmediato:", (err as Error).message));
  }
  refresh();
  return res;
}

export async function queueInvitationsAction(
  weddingId: string,
  groupIds: string[],
  templateId: string,
  scheduledLocal: string | null,
  requestId: string,
): Promise<ActionResult<QueueResult>> {
  if (!uuidList.min(1).safeParse(groupIds).success || !z.uuid().safeParse(templateId).success) return invalid();
  const { queueInvitations } = await import("@/lib/whatsapp/queue");
  return sendWith(weddingId, scheduledLocal || null, requestId, (tx, o) => queueInvitations(tx, weddingId, groupIds, templateId, o));
}

/** Reintenta los fallidos. `force` (un solo grupo): también el que quedó sin confirmar, ya revisado por una persona. */
export async function retryFailedAction(weddingId: string, groupIds: string[], requestId: string, force = false): Promise<ActionResult<QueueResult>> {
  if (!uuidList.min(1).safeParse(groupIds).success || (force && groupIds.length !== 1)) return invalid();
  const { releaseUncertain, retryFailed } = await import("@/lib/whatsapp/queue");
  return sendWith(weddingId, null, requestId, async (tx, o) => {
    if (force) await releaseUncertain(tx, weddingId, groupIds[0]!);
    return retryFailed(tx, weddingId, groupIds, o);
  });
}

const customMessageSchema = z.object({
  target: z.union([z.literal("all"), uuidList.min(1)]),
  message: z.string().trim().min(1).max(700),
});

/**
 * Mensaje personalizado a todos los invitados (o a los seleccionados) por la API de WhatsApp.
 * Cada mensaje lleva el enlace de la invitación del grupo (va fijo en la plantilla).
 */
export async function sendCustomMessageAction(
  weddingId: string,
  target: "all" | string[],
  message: string,
  scheduledLocal: string | null,
  requestId: string,
): Promise<ActionResult<QueueResult>> {
  const parsed = customMessageSchema.safeParse({ target, message });
  if (!parsed.success) return invalid();
  const { queueCustomMessage } = await import("@/lib/whatsapp/queue");
  return sendWith(weddingId, scheduledLocal || null, requestId, (tx, o) => queueCustomMessage(tx, weddingId, parsed.data.target, parsed.data.message, o));
}

/** El equipo registra que estos invitados aceptaron recibir mensajes (o lo retira). */
export async function setConsentAction(weddingId: string, groupIds: string[], value: boolean): Promise<ActionResult<number>> {
  if (!uuidList.min(1).safeParse(groupIds).success || typeof value !== "boolean") return invalid();
  const { setConsent } = await import("@/lib/whatsapp/queue");
  const res = await staffAction((tx) => setConsent(tx, weddingId, groupIds, value));
  if (res.ok) refresh();
  return res;
}

/** Marca una plantilla como aprobada por Meta. Sin esto no se usa en envíos reales. Solo super admin. */
export async function setTemplateApprovedAction(templateId: string, approved: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(templateId).success || typeof approved !== "boolean") return invalid();
  const user = await requireSuperAdmin();
  try {
    await withUser(user.id, (tx) =>
      tx.query(`update public.wa_templates set approved_at = case when $2::boolean then coalesce(approved_at, now()) end where id = $1`, [templateId, approved]),
    );
    refresh();
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: errorText("FORBIDDEN") };
  }
}

/** Mensajes sin asignar: buscar el invitado, asignarlo (pasa a la bandeja de su boda) o descartarlo. */
export async function searchGroupsAction(query: string) {
  type Matches = Awaited<ReturnType<typeof import("@/lib/whatsapp/unassigned").searchGroups>>;
  if (typeof query !== "string" || query.trim().length < 2 || query.length > 80) return invalid<Matches>();
  const { searchGroups } = await import("@/lib/whatsapp/unassigned");
  return staffAction((tx) => searchGroups(tx, query));
}

export async function assignUnassignedAction(id: string, groupId: string): Promise<ActionResult<string>> {
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(groupId).success) return invalid();
  const { assignUnassigned } = await import("@/lib/whatsapp/unassigned");
  // Sin refresh(): la tarjeta queda en pantalla con el enlace a la bandeja; la lista se actualiza al volver.
  return staffAction((tx) => assignUnassigned(tx, id, groupId));
}

export async function discardUnassignedAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return invalid();
  const { discardUnassigned } = await import("@/lib/whatsapp/unassigned");
  const res = await staffAction(async (tx) => {
    await discardUnassigned(tx, id);
    return null;
  });
  return res;
}

export async function customManualLinksAction(weddingId: string, target: "all" | string[], message: string) {
  type Links = Awaited<ReturnType<typeof import("@/lib/whatsapp/queue").customManualLinks>>;
  const parsed = customMessageSchema.safeParse({ target, message });
  if (!parsed.success) return invalid<Links>();
  const { customManualLinks } = await import("@/lib/whatsapp/queue");
  return staffAction((tx) => customManualLinks(tx, weddingId, parsed.data.target, parsed.data.message));
}

export async function manualLinksAction(weddingId: string, groupIds: string[], templateId: string) {
  if (!uuidList.safeParse(groupIds).success) return invalid<Awaited<ReturnType<typeof import("@/lib/whatsapp/queue").manualLinks>>>();
  const { manualLinks } = await import("@/lib/whatsapp/queue");
  return staffAction((tx) => manualLinks(tx, weddingId, groupIds, templateId));
}

export async function markSentAction(weddingId: string, groupId: string, body: string): Promise<ActionResult> {
  const { markSentManually } = await import("@/lib/whatsapp/queue");
  const res = await staffAction(async (tx) => {
    await markSentManually(tx, weddingId, groupId, body.slice(0, 4000));
    return null;
  });
  if (res.ok) refresh();
  return res;
}

const rulesSchema = z.object({
  rules: z
    .array(
      z.object({
        days: z.coerce.number().int().min(0).max(120),
        templateId: z.uuid().nullable(),
        maxAttempts: z.coerce.number().int().min(1).max(5),
        active: z.boolean(),
      }),
    )
    .max(6),
  window: z.object({ from: z.string().regex(/^\d{2}:\d{2}$/), to: z.string().regex(/^\d{2}:\d{2}$/) }),
});

export async function saveRemindersAction(weddingId: string, raw: unknown): Promise<ActionResult> {
  const parsed = rulesSchema.safeParse(raw);
  if (!parsed.success || parsed.data.window.from >= parsed.data.window.to) return invalid();
  const { rules, window } = parsed.data;
  const res = await staffAction(async (tx) => {
    await tx.query(`update public.weddings set reminder_window = $2::jsonb where id = $1`, [weddingId, JSON.stringify(window)]);
    const keep = [...new Set(rules.map((r) => r.days))];
    await tx.query(`delete from public.reminder_rules where wedding_id = $1 and not (days_before_deadline = any($2::int[]))`, [weddingId, `{${keep.join(",")}}`]);
    for (const r of rules) {
      await tx.query(
        `insert into public.reminder_rules (wedding_id, days_before_deadline, template_id, max_attempts, is_active)
         values ($1, $2, $3, $4, $5)
         on conflict (wedding_id, days_before_deadline) do update
           set template_id = excluded.template_id, max_attempts = excluded.max_attempts, is_active = excluded.is_active`,
        [weddingId, r.days, r.templateId, r.maxAttempts, r.active],
      );
    }
    return null;
  });
  if (res.ok) refresh();
  return res;
}

/** Corre el programador ya (además del cron cada 5 min). Útil para probar. */
export async function runSchedulerNowAction(): Promise<ActionResult<{ planned: number; sent: number }>> {
  await requireStaff();
  const { tick } = await import("@/lib/whatsapp/dispatch");
  const r = await tick();
  refresh();
  return { ok: true, data: { planned: r.reminders.planned, sent: r.reminders.sent + r.queue.sent } };
}

export async function replyInboxAction(weddingId: string, threadId: string, body: string): Promise<ActionResult> {
  const text = body.trim().slice(0, 4000);
  if (!text) return invalid();
  const thread = await staffAction(async (tx) => {
    const [t] = await tx.query<{ phone_e164: string; group_id: string | null; last_in: Date | null; opted_out: boolean }>(
      `select t.phone_e164, t.group_id,
              exists (select 1 from public.guest_groups g where g.id = t.group_id and g.opted_out_at is not null) as opted_out,
              (select max(m.created_at) from public.messages m where m.wedding_id = t.wedding_id and m.phone_e164 = t.phone_e164 and m.direction = 'entrante') as last_in
       from public.inbox_threads t where t.id = $1 and t.wedding_id = $2`,
      [threadId, weddingId],
    );
    if (!t) throw new Error("FORBIDDEN");
    if (t.opted_out) throw new Error("OPTED_OUT");
    return t;
  });
  if (!thread.ok) return thread;
  if (!thread.data.last_in || Date.now() - new Date(thread.data.last_in).getTime() > 24 * 3600 * 1000) {
    return { ok: false, error: (await import("@/i18n")).getMessages().admin.whatsapp.inbox.outside24h };
  }
  const { sendMode } = await import("@/lib/whatsapp/config");
  const mode = sendMode();
  if (mode === "misconfigured") return { ok: false, error: errorText("WHATSAPP_MISCONFIGURED") };
  const { getProvider } = await import("@/lib/whatsapp/provider");
  const sent = await (await getProvider(mode === "live" ? "meta" : "mock")).sendText({ to: thread.data.phone_e164, body: text });
  if (!sent.ok) return { ok: false, error: sent.error };
  const res = await staffAction((tx) =>
    tx.query(
      `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, sent_at, created_by, simulated)
       values ($1, $2, 'saliente', 'whatsapp_api', 'enviado', $3, $4, $5, now(), auth.uid(), $6)`,
      [weddingId, thread.data.group_id, thread.data.phone_e164, sent.waId, text, mode !== "live"],
    ),
  );
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

export async function markThreadReadAction(threadId: string): Promise<ActionResult> {
  const res = await staffAction((tx) => tx.query(`update public.inbox_threads set unread_count = 0 where id = $1`, [threadId]));
  return res.ok ? { ok: true, data: null } : res;
}

export async function addQuickReplyAction(weddingId: string, title: string, body: string): Promise<ActionResult> {
  if (!title.trim() || !body.trim()) return invalid();
  const res = await staffAction((tx) =>
    tx.query(
      `insert into public.quick_replies (organization_id, wedding_id, title, body)
       select organization_id, id, $2, $3 from public.weddings where id = $1`,
      [weddingId, title.trim().slice(0, 80), body.trim().slice(0, 2000)],
    ),
  );
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

/** SOLO con la base local: inyecta un mensaje entrante. En producción podría dar de baja a un invitado real. */
export async function simulateInboundAction(phone: string, body: string): Promise<ActionResult> {
  await requireStaff();
  const { usingLocalDb } = await import("@/lib/invitation/backend");
  if (!usingLocalDb) return { ok: false, error: errorText("FORBIDDEN") };
  const { toE164 } = await import("@/lib/phone");
  const p = toE164(phone);
  if (!p.ok) return { ok: false, error: errorText("PHONE_INVALID") };
  const { recordInboundEvents } = await import("@/lib/whatsapp/dispatch");
  const { randomUUID } = await import("node:crypto");
  await recordInboundEvents([{ phone: p.e164, userId: null, name: null, waId: `wamid.sim.${randomUUID()}`, body, at: new Date(), payload: { simulated: true } }]);
  refresh();
  return { ok: true, data: null };
}

// ---------------------------------------------------------------------------
// Fase 6: check-in, mesas, álbum, privacidad
// ---------------------------------------------------------------------------
export async function setCheckinPinAction(weddingId: string, pin: string): Promise<ActionResult> {
  if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: "El PIN debe tener de 4 a 8 dígitos." };
  const res = await staffAction(async (tx) => {
    await tx.query(`select public.set_checkin_pin($1, $2)`, [weddingId, pin]);
    return null;
  });
  if (res.ok) refresh();
  return res;
}

export async function saveTableAction(weddingId: string, input: { id?: string; name: string; capacity: number | null }): Promise<ActionResult> {
  const name = input.name.trim().slice(0, 60);
  if (!name) return invalid();
  const cap = input.capacity && input.capacity > 0 ? Math.min(Math.floor(input.capacity), 200) : null;
  const res = await staffAction((tx) =>
    input.id
      ? tx.query(`update public.seating_tables set name = $3, capacity = $4 where id = $1 and wedding_id = $2`, [input.id, weddingId, name, cap])
      : tx.query(
          `insert into public.seating_tables (wedding_id, name, capacity, sort)
           values ($1, $2, $3, coalesce((select max(sort) + 1 from public.seating_tables where wedding_id = $1), 1))`,
          [weddingId, name, cap],
        ),
  );
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

export async function deleteTableAction(weddingId: string, tableId: string): Promise<ActionResult> {
  const res = await staffAction((tx) => tx.query(`delete from public.seating_tables where id = $1 and wedding_id = $2`, [tableId, weddingId]));
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

export async function assignTableAction(weddingId: string, groupId: string, tableId: string | null): Promise<ActionResult> {
  const res = await staffAction((tx) =>
    tx.query(`update public.guest_groups set table_id = $3 where id = $1 and wedding_id = $2`, [groupId, weddingId, tableId || null]),
  );
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

export async function deleteAlbumPhotoAction(weddingId: string, photoId: string): Promise<ActionResult> {
  const res = await staffAction(async (tx) => {
    const [row] = await tx.query<{ storage_path: string }>(
      `delete from public.photos where id = $1 and wedding_id = $2 and kind = 'album_invitados' returning storage_path`,
      [photoId, weddingId],
    );
    return row?.storage_path ?? null;
  });
  if (res.ok && res.data) {
    const { isSupabaseConfigured } = await import("@/lib/env");
    if (isSupabaseConfigured) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      await createAdminClient().storage.from("guest-album").remove([res.data]);
    }
  }
  if (res.ok) refresh();
  return res.ok ? { ok: true, data: null } : res;
}

export async function anonymizeGuestsAction(weddingId: string, confirmText: string): Promise<ActionResult<number>> {
  if (confirmText.trim().toUpperCase() !== "ANONIMIZAR") return { ok: false, error: "Escribe ANONIMIZAR para confirmar." };
  const user = await requireSuperAdmin();
  try {
    const rows = await withUser(user.id, (tx) => tx.query<{ n: number }>(`select public.anonymize_wedding_guests($1) as n`, [weddingId]));
    refresh();
    return { ok: true, data: rows[0]?.n ?? 0 };
  } catch {
    return { ok: false, error: errorText("FORBIDDEN") };
  }
}

// ---------------------------------------------------------------------------
// Catálogo (solo super admin): paquetes, complementos, plantillas, países
// ---------------------------------------------------------------------------
async function superAdminTx(fn: (tx: import("@/lib/db").Tx) => Promise<unknown>): Promise<ActionResult> {
  const user = await requireSuperAdmin();
  try {
    await withUser(user.id, fn);
    refresh();
    return { ok: true, data: null };
  } catch (err) {
    console.error("[catálogo]", err);
    return { ok: false, error: errorText("FORBIDDEN") };
  }
}

const planSchema = z.object({
  code: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300),
  price_usd: z.coerce.number().min(0).max(100000),
  is_featured: z.boolean(),
  is_active: z.boolean(),
  features: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])),
});

export async function savePlanAction(raw: unknown): Promise<ActionResult> {
  const p = planSchema.safeParse(raw);
  if (!p.success) return invalid();
  return superAdminTx(async (tx) => {
    if (p.data.is_featured) await tx.query(`update public.plans set is_featured = false where code <> $1`, [p.data.code]);
    await tx.query(
      `update public.plans set name = $2, description = $3, price_usd = $4, is_featured = $5, is_active = $6, features = $7::jsonb where code = $1`,
      [p.data.code, p.data.name, p.data.description, p.data.price_usd, p.data.is_featured, p.data.is_active, JSON.stringify(p.data.features)],
    );
  });
}

export async function saveAddonAction(raw: unknown): Promise<ActionResult> {
  const p = z
    .object({ code: z.string(), name: z.string().trim().min(1).max(80), price_usd: z.coerce.number().min(0).max(10000), is_active: z.boolean() })
    .safeParse(raw);
  if (!p.success) return invalid();
  return superAdminTx((tx) =>
    tx.query(`update public.addons set name = $2, price_usd = $3, is_active = $4 where code = $1`, [p.data.code, p.data.name, p.data.price_usd, p.data.is_active]),
  );
}

export async function saveTemplateFlagsAction(code: string, isActive: boolean, showOnLanding: boolean): Promise<ActionResult> {
  const { getTemplate } = await import("@/invitation/templates/registry");
  if (isActive && getTemplate(code).code !== code) return { ok: false, error: "Esta plantilla todavía no está programada." };
  return superAdminTx((tx) => tx.query(`update public.templates set is_active = $2, show_on_landing = $3 where code = $1`, [code, isActive, showOnLanding]));
}

export async function saveCountryAction(code: string, privacy: string, paymentMethods: string, usdRate: number | null): Promise<ActionResult> {
  if (privacy.trim().length < 20) return invalid();
  const methods = paymentMethods.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);
  const rate = usdRate && usdRate > 0 ? usdRate : null;
  return superAdminTx((tx) =>
    tx.query(`update public.country_settings set privacy_notice_md = $2, payment_methods = $3::jsonb, usd_rate = $4 where country_code = $1`, [
      code,
      privacy.trim().slice(0, 5000),
      JSON.stringify(methods),
      rate,
    ]),
  );
}
