import { pgArray, pgJson, type Tx } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { formatShortDate } from "@/invitation/format";
import {
  buttonFor,
  CUSTOM_TEMPLATE_NAME,
  manualText,
  paramsFor,
  personalize,
  renderTemplate,
  toMetaParam,
  waMeLink,
  type TemplateVars,
} from "./templates";

/**
 * Operaciones del staff sobre los envíos. Corren como el usuario (withUser): la RLS impide tocar otra boda,
 * y cada consulta filtra además por `wedding_id`, así que un ID ajeno simplemente no aparece.
 */
export type TemplateRow = {
  id: string;
  name: string;
  language: string;
  purpose: string;
  body_preview: string;
  variables: string[];
  button_variable: string | null;
  approved: boolean;
};
const TEMPLATE_COLUMNS = `id, name, language, purpose::text, body_preview, variables, button_variable, (approved_at is not null) as approved`;

/** Plantillas fijas (la del mensaje personalizado tiene su propio editor). */
export function listTemplates(tx: Tx) {
  return tx.query<TemplateRow>(
    `select ${TEMPLATE_COLUMNS} from public.wa_templates where is_active and name <> $1 order by purpose, name`,
    [CUSTOM_TEMPLATE_NAME],
  );
}

/** Lo que el panel necesita para la vista previa del mensaje personalizado. */
export async function customMessageContext(tx: Tx, weddingId: string) {
  const [tpl] = await tx.query<{ id: string; body_preview: string; approved: boolean }>(
    `select id, body_preview, (approved_at is not null) as approved from public.wa_templates
     where name = $1 and is_active order by language = 'es' desc limit 1`,
    [CUSTOM_TEMPLATE_NAME],
  );
  const [w] = await tx.query<{ title: string }>(
    `select coalesce(display_title, partner_1_name || coalesce(' & ' || partner_2_name, '')) as title from public.weddings where id = $1`,
    [weddingId],
  );
  return { templateId: tpl?.id ?? null, templateBody: tpl?.body_preview ?? null, approved: tpl?.approved ?? false, coupleTitle: w?.title ?? "", siteUrl };
}

type GroupForSend = {
  id: string;
  display_name: string;
  phone_e164: string | null;
  token: string;
  opted_out_at: Date | null;
  wa_consent_at: Date | null;
  invitation_sent_at: Date | null;
  title: string;
  event_at: Date;
  timezone: string;
};

async function groupsForSend(tx: Tx, weddingId: string, groupIds: string[]) {
  return tx.query<GroupForSend>(
    `select g.id, g.display_name, g.phone_e164, g.token, g.opted_out_at, g.wa_consent_at, g.invitation_sent_at,
            coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as title, w.event_at, w.timezone
     from public.guest_groups g join public.weddings w on w.id = g.wedding_id
     where g.wedding_id = $1 and g.id = any($2::uuid[])
     order by g.seq`,
    [weddingId, pgArray(groupIds)],
  );
}

const varsFor = (g: GroupForSend): TemplateVars => ({
  groupName: toMetaParam(g.display_name),
  coupleTitle: toMetaParam(g.title),
  link: `${siteUrl}/i/${g.token}`,
  path: `i/${g.token}`,
  eventDate: formatShortDate(new Date(g.event_at).toISOString(), g.timezone, "es"),
});

/** Por qué se omitió cada grupo. */
export type Skipped = { noPhone: number; optedOut: number; noConsent: number; already: number };
export type QueueResult = { queued: number; skipped: Skipped; duplicate: boolean };
export type QueueOptions = {
  scheduledFor: Date | null;
  /** Modo simulado: el mensaje queda marcado y nunca llega a Meta, aunque después se activen los envíos. */
  simulated: boolean;
  /** Identifica el clic de confirmar: repetir la solicitud no crea otro envío. */
  requestId: string | null;
};
const noSkips = (): Skipped => ({ noPhone: 0, optedOut: 0, noConsent: 0, already: 0 });

function eligible(groups: GroupForSend[], skipped: Skipped) {
  return groups.filter((g) => {
    if (!g.phone_e164) skipped.noPhone++;
    else if (g.opted_out_at) skipped.optedOut++;
    else if (!g.wa_consent_at) skipped.noConsent++;
    else return true;
    return false;
  });
}

function requireApproved(tpl: TemplateRow, simulated: boolean) {
  if (!simulated && !tpl.approved) throw new Error("TEMPLATE_NOT_APPROVED");
}

/** Crea el lote. null = esta solicitud ya se procesó. */
async function createBatch(tx: Tx, weddingId: string, tpl: TemplateRow, filter: object, o: QueueOptions): Promise<string | null> {
  const [batch] = await tx.query<{ id: string }>(
    `insert into public.send_batches (wedding_id, template_id, channel, filter, scheduled_for, status, created_by, request_id)
     values ($1, $2, 'whatsapp_api', $3::jsonb, $4, 'programado', auth.uid(), $5)
     on conflict (request_id) where request_id is not null do nothing returning id`,
    [weddingId, tpl.id, pgJson(filter), o.scheduledFor, o.requestId],
  );
  return batch?.id ?? null;
}

/** true si quedó en la cola; false si ya había un mensaje vigente con la misma clave. */
async function enqueue(
  tx: Tx,
  m: { weddingId: string; group: GroupForSend; tpl: TemplateRow; batchId: string; body: string; params: string[]; button: string | null; dedupeKey: string | null },
  o: QueueOptions,
): Promise<boolean> {
  const rows = await tx.query(
    `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, template_id, batch_id, body, payload, scheduled_for, created_by, simulated, dedupe_key)
     values ($1, $2, 'saliente', 'whatsapp_api', 'en_cola', $3, $4, $5, $6, $7::jsonb, $8, auth.uid(), $9, $10)
     on conflict (dedupe_key) where dedupe_key is not null do nothing returning id`,
    [
      m.weddingId,
      m.group.id,
      m.group.phone_e164,
      m.tpl.id,
      m.batchId,
      m.body,
      pgJson({ template: m.tpl.name, language: m.tpl.language, params: m.params, button: m.button }),
      o.scheduledFor,
      o.simulated,
      m.dedupeKey && o.simulated ? `sim:${m.dedupeKey}` : m.dedupeKey,
    ],
  );
  return rows.length > 0;
}

async function saveTotals(tx: Tx, batchId: string, queued: number, skipped: Skipped) {
  await tx.query(`update public.send_batches set totals = $2::jsonb where id = $1`, [batchId, pgJson({ queued, skipped })]);
}

async function invitationTemplate(tx: Tx, templateId: string) {
  const [tpl] = await tx.query<TemplateRow>(
    `select ${TEMPLATE_COLUMNS} from public.wa_templates where id = $1 and is_active and purpose = 'invitacion' and name <> $2`,
    [templateId, CUSTOM_TEMPLATE_NAME],
  );
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  return tpl;
}

/** Encola la invitación. Omite a quien no tiene teléfono, no aceptó, se dio de baja o ya fue invitado. */
export async function queueInvitations(tx: Tx, weddingId: string, groupIds: string[], templateId: string, o: QueueOptions): Promise<QueueResult> {
  const tpl = await invitationTemplate(tx, templateId);
  requireApproved(tpl, o.simulated);
  const skipped = noSkips();
  const groups = eligible(await groupsForSend(tx, weddingId, groupIds), skipped);
  const batchId = await createBatch(tx, weddingId, tpl, { groups: groupIds.length }, o);
  if (!batchId) return { queued: 0, skipped, duplicate: true };
  let queued = 0;
  for (const g of groups) {
    const vars = varsFor(g);
    const params = paramsFor(tpl.variables, vars);
    const ok =
      !g.invitation_sent_at &&
      (await enqueue(
        tx,
        { weddingId, group: g, tpl, batchId, body: renderTemplate(tpl.body_preview, params), params, button: buttonFor(tpl.button_variable, vars), dedupeKey: `inv:${g.id}` },
        o,
      ));
    if (ok) queued++;
    else skipped.already++;
  }
  await saveTotals(tx, batchId, queued, skipped);
  return { queued, skipped, duplicate: false };
}

async function customTemplate(tx: Tx) {
  const [tpl] = await tx.query<TemplateRow>(
    `select ${TEMPLATE_COLUMNS} from public.wa_templates where name = $1 and is_active order by language = 'es' desc limit 1`,
    [CUSTOM_TEMPLATE_NAME],
  );
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  return tpl;
}

/** Todos los grupos de la boda (los filtros de teléfono, consentimiento y bajas se aplican al encolar). */
async function allGroupIds(tx: Tx, weddingId: string) {
  return (await tx.query<{ id: string }>(`select id from public.guest_groups where wedding_id = $1`, [weddingId])).map((r) => r.id);
}

/**
 * Mensaje personalizado por WhatsApp (plantilla `mensaje_personalizado`): el texto lo escribe el staff
 * ({nombre} y {pareja} se reemplazan por grupo) y el enlace de la invitación lo pone siempre la plantilla.
 * `groupIds = "all"` → todos los invitados que pueden recibir mensajes.
 */
export async function queueCustomMessage(tx: Tx, weddingId: string, groupIds: string[] | "all", message: string, o: QueueOptions): Promise<QueueResult> {
  const tpl = await customTemplate(tx);
  requireApproved(tpl, o.simulated);
  const ids = groupIds === "all" ? await allGroupIds(tx, weddingId) : groupIds;
  const skipped = noSkips();
  const groups = eligible(await groupsForSend(tx, weddingId, ids), skipped);
  if (!groups.length) return { queued: 0, skipped, duplicate: false };
  const batchId = await createBatch(tx, weddingId, tpl, { groups: groupIds === "all" ? "all" : ids.length, message }, o);
  if (!batchId) return { queued: 0, skipped, duplicate: true };
  let queued = 0;
  for (const g of groups) {
    const vars = varsFor(g);
    const text = personalize(message, vars);
    // Historial: el texto tal cual se escribió. API: el parámetro sin saltos de línea (regla de Meta).
    const body = renderTemplate(tpl.body_preview, paramsFor(tpl.variables, { ...vars, message: text }));
    const params = paramsFor(tpl.variables, { ...vars, message: toMetaParam(text) });
    if (await enqueue(tx, { weddingId, group: g, tpl, batchId, body, params, button: buttonFor(tpl.button_variable, vars), dedupeKey: `lote:${batchId}:${g.id}` }, o)) queued++;
  }
  await saveTotals(tx, batchId, queued, skipped);
  return { queued, skipped, duplicate: false };
}

/**
 * Reintenta el último mensaje fallido de cada grupo. Las invitaciones pasan por las mismas reglas de siempre;
 * los mensajes personalizados se copian una sola vez. Los recordatorios los maneja su propio programador.
 * Lo que quedó SIN_CONFIRMAR no se toca: ver `releaseUncertain`.
 */
export async function retryFailed(tx: Tx, weddingId: string, groupIds: string[], o: QueueOptions): Promise<QueueResult> {
  const failed = await tx.query<{ id: string; group_id: string; template_id: string; name: string; body: string; payload: { params: string[]; button?: string | null } }>(
    `select x.id, x.group_id, x.template_id, t.name, x.body, x.payload
     from public.guest_groups g
     join lateral (
       select * from public.messages m where m.group_id = g.id and m.direction = 'saliente' and m.template_id is not null
       order by m.created_at desc, m.last_attempt_at desc nulls last limit 1
     ) x on true
     join public.wa_templates t on t.id = x.template_id and t.purpose = 'invitacion'
     where g.wedding_id = $1 and g.id = any($2::uuid[]) and x.status = 'fallido'
       and x.error_code is distinct from 'SIN_CONFIRMAR' and x.reminder_job_id is null`,
    [weddingId, pgArray(groupIds)],
  );
  const total: QueueResult = { queued: 0, skipped: noSkips(), duplicate: false };
  const add = (r: QueueResult) => {
    total.queued += r.queued;
    for (const k of Object.keys(r.skipped) as (keyof Skipped)[]) total.skipped[k] += r.skipped[k];
  };
  const byTemplate = new Map<string, string[]>();
  for (const f of failed) if (f.name !== CUSTOM_TEMPLATE_NAME) byTemplate.set(f.template_id, [...(byTemplate.get(f.template_id) ?? []), f.group_id]);
  // La clave por invitado ya impide duplicar; el requestId solo cubre el lote del mensaje personalizado.
  for (const [templateId, ids] of byTemplate) add(await queueInvitations(tx, weddingId, ids, templateId, { ...o, requestId: null }));

  const custom = failed.filter((f) => f.name === CUSTOM_TEMPLATE_NAME);
  if (custom.length) {
    const tpl = await customTemplate(tx);
    requireApproved(tpl, o.simulated);
    const groups = eligible(await groupsForSend(tx, weddingId, custom.map((f) => f.group_id)), total.skipped);
    const batchId = groups.length ? await createBatch(tx, weddingId, tpl, { retry: custom.length }, o) : null;
    if (groups.length && !batchId) return { ...total, duplicate: true };
    for (const g of groups) {
      const f = custom.find((x) => x.group_id === g.id)!;
      const ok = await enqueue(
        tx,
        { weddingId, group: g, tpl, batchId: batchId!, body: f.body, params: f.payload.params, button: f.payload.button ?? null, dedupeKey: `reintento:${f.id}` },
        o,
      );
      if (ok) total.queued++;
      else total.skipped.already++;
    }
  }
  return total;
}

/** Una persona revisó un envío SIN_CONFIRMAR y decide repetirlo: se libera para poder reintentar. */
export async function releaseUncertain(tx: Tx, weddingId: string, groupId: string): Promise<void> {
  await tx.query(
    `update public.messages set error_code = 'REVISADO', error_detail = 'Sin confirmación de WhatsApp. El equipo decidió reenviarlo.'
     where wedding_id = $1 and group_id = $2 and status = 'fallido' and error_code = 'SIN_CONFIRMAR'`,
    [weddingId, groupId],
  );
}

/** Plan B del mensaje personalizado: enlaces wa.me con el texto (y el enlace) listos. */
export async function customManualLinks(tx: Tx, weddingId: string, groupIds: string[] | "all", message: string) {
  const tpl = await customTemplate(tx);
  const ids = groupIds === "all" ? await allGroupIds(tx, weddingId) : groupIds;
  return (await groupsForSend(tx, weddingId, ids)).filter((g) => !g.opted_out_at).map((g) => {
    const vars = varsFor(g);
    return manualLink(g, manualText(tpl, { ...vars, message: personalize(message, vars) }));
  });
}

/** Plan B sin API: enlaces wa.me con el texto listo, uno por grupo. */
export async function manualLinks(tx: Tx, weddingId: string, groupIds: string[], templateId: string) {
  const tpl = await invitationTemplate(tx, templateId);
  return (await groupsForSend(tx, weddingId, groupIds)).filter((g) => !g.opted_out_at).map((g) => manualLink(g, manualText(tpl, varsFor(g))));
}

const manualLink = (g: GroupForSend, text: string) => ({
  id: g.id,
  display_name: g.display_name,
  phone_e164: g.phone_e164,
  text,
  url: g.phone_e164 ? waMeLink(g.phone_e164, text) : null,
});

/** Marca como enviado a mano (plan B): queda en el historial del grupo y en el panel de la pareja. */
export async function markSentManually(tx: Tx, weddingId: string, groupId: string, body: string): Promise<void> {
  const rows = await tx.query(
    `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, body, sent_at, created_by)
     select $1, g.id, 'saliente', 'wa_me_manual', 'enviado', g.phone_e164, $3, now(), auth.uid()
     from public.guest_groups g where g.id = $2 and g.wedding_id = $1
     returning id`,
    [weddingId, groupId, body],
  );
  if (!rows.length) throw new Error("FORBIDDEN");
  // Si además estaba en la cola de la API, se cancela para que no le llegue dos veces.
  await tx.query(
    `update public.messages set status = 'fallido', error_code = 'MANUAL', error_detail = 'Se envió a mano antes de que saliera de la cola.'
     where wedding_id = $1 and group_id = $2 and status = 'en_cola' and locked_at is null and dedupe_key like '%inv:%'`,
    [weddingId, groupId],
  );
  await tx.query(`update public.guest_groups set invitation_sent_at = coalesce(invitation_sent_at, now()) where id = $1`, [groupId]);
}

/** Registra (o retira) que los invitados aceptaron recibir mensajes. Devuelve cuántos cambió. */
export async function setConsent(tx: Tx, weddingId: string, groupIds: string[], value: boolean): Promise<number> {
  const rows = await tx.query(
    value
      ? `update public.guest_groups set wa_consent_at = now(), wa_consent_by = auth.uid(), wa_consent_source = 'panel'
         where wedding_id = $1 and id = any($2::uuid[]) and phone_e164 is not null and wa_consent_at is null returning id`
      : `update public.guest_groups set wa_consent_at = null
         where wedding_id = $1 and id = any($2::uuid[]) and wa_consent_at is not null returning id`,
    [weddingId, pgArray(groupIds)],
  );
  return rows.length;
}

export type SendRow = {
  group_id: string;
  display_name: string;
  phone_e164: string | null;
  opted_out: boolean;
  consent: boolean;
  rsvp: "pendiente" | "confirmado" | "rechazado";
  last_status: string | null;
  last_channel: string | null;
  last_at: Date | null;
  last_error: string | null;
  last_error_code: string | null;
  last_simulated: boolean | null;
  last_is_reminder: boolean | null;
  invitation_sent_at: Date | null;
};

/** Estado de envío por grupo (último mensaje saliente con plantilla o a mano). */
export function sendStatus(tx: Tx, weddingId: string) {
  return tx.query<SendRow>(
    `select g.id as group_id, g.display_name, g.phone_e164, (g.opted_out_at is not null) as opted_out, (g.wa_consent_at is not null) as consent, r.status as rsvp,
            m.status::text as last_status, m.channel::text as last_channel, coalesce(m.read_at, m.delivered_at, m.sent_at, m.last_attempt_at, m.created_at) as last_at,
            m.error_detail as last_error, m.error_code as last_error_code, m.simulated as last_simulated,
            (m.reminder_job_id is not null) as last_is_reminder, g.invitation_sent_at
     from public.guest_groups g
     join public.rsvps r on r.group_id = g.id
     left join lateral (
       select * from public.messages x where x.group_id = g.id and x.direction = 'saliente'
         and (x.template_id is not null or x.channel = 'wa_me_manual')
       order by x.created_at desc, x.last_attempt_at desc nulls last limit 1
     ) m on true
     where g.wedding_id = $1
     order by g.seq`,
    [weddingId],
  );
}
