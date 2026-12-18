import { pgArray, pgJson, type Tx } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { CUSTOM_TEMPLATE_NAME, paramsFor, personalize, renderTemplate, toMetaParam, waMeLink } from "./templates";

/**
 * Operaciones del staff sobre los envíos (corren como el usuario: RLS de la boda).
 */
export type TemplateRow = { id: string; name: string; language: string; purpose: string; body_preview: string; variables: string[] };

/** Plantillas fijas (la del mensaje personalizado tiene su propio editor). */
export function listTemplates(tx: Tx) {
  return tx.query<TemplateRow>(
    `select id, name, language, purpose::text, body_preview, variables from public.wa_templates
     where is_active and name <> $1 order by purpose, name`,
    [CUSTOM_TEMPLATE_NAME],
  );
}

/** Lo que el panel necesita para la vista previa del mensaje personalizado. */
export async function customMessageContext(tx: Tx, weddingId: string) {
  const [tpl] = await tx.query<{ body_preview: string }>(
    `select body_preview from public.wa_templates where name = $1 and is_active order by language = 'es' desc limit 1`,
    [CUSTOM_TEMPLATE_NAME],
  );
  const [w] = await tx.query<{ title: string }>(
    `select coalesce(display_title, partner_1_name || coalesce(' & ' || partner_2_name, '')) as title from public.weddings where id = $1`,
    [weddingId],
  );
  return { templateBody: tpl?.body_preview ?? null, coupleTitle: w?.title ?? "", siteUrl };
}

type GroupForSend = { id: string; display_name: string; phone_e164: string | null; token: string; opted_out_at: Date | null; title: string };

async function groupsForSend(tx: Tx, weddingId: string, groupIds: string[]) {
  return tx.query<GroupForSend>(
    `select g.id, g.display_name, g.phone_e164, g.token, g.opted_out_at,
            coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as title
     from public.guest_groups g join public.weddings w on w.id = g.wedding_id
     where g.wedding_id = $1 and g.id = any($2::uuid[])
     order by g.seq`,
    [weddingId, pgArray(groupIds)],
  );
}

/** Encola invitaciones con plantilla (envío inmediato o programado). Omite grupos sin teléfono o dados de baja. */
export async function queueInvitations(
  tx: Tx,
  weddingId: string,
  groupIds: string[],
  templateId: string,
  scheduledFor: Date | null,
): Promise<{ queued: number; skipped: number; batchId: string }> {
  const [tpl] = await tx.query<TemplateRow>(`select id, name, language, purpose::text, body_preview, variables from public.wa_templates where id = $1`, [templateId]);
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  const groups = await groupsForSend(tx, weddingId, groupIds);
  const sendable = groups.filter((g) => g.phone_e164 && !g.opted_out_at);
  const [batch] = await tx.query<{ id: string }>(
    `insert into public.send_batches (wedding_id, template_id, channel, filter, scheduled_for, status, totals, created_by)
     values ($1, $2, 'whatsapp_api', $3::jsonb, $4, 'programado', $5::jsonb, auth.uid()) returning id`,
    [weddingId, tpl.id, pgJson({ groups: groupIds.length }), scheduledFor, pgJson({ queued: sendable.length, skipped: groups.length - sendable.length })],
  );
  for (const g of sendable) {
    const params = paramsFor(tpl.variables, { groupName: g.display_name, coupleTitle: g.title, link: `${siteUrl}/i/${g.token}` });
    await tx.query(
      `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, template_id, batch_id, body, payload, scheduled_for, created_by)
       values ($1, $2, 'saliente', 'whatsapp_api', 'en_cola', $3, $4, $5, $6, $7::jsonb, $8, auth.uid())`,
      [weddingId, g.id, g.phone_e164, tpl.id, batch!.id, renderTemplate(tpl.body_preview, params), pgJson({ template: tpl.name, language: tpl.language, params }), scheduledFor],
    );
  }
  return { queued: sendable.length, skipped: groups.length - sendable.length, batchId: batch!.id };
}

async function customTemplate(tx: Tx) {
  const [tpl] = await tx.query<TemplateRow>(
    `select id, name, language, purpose::text, body_preview, variables from public.wa_templates
     where name = $1 and is_active order by language = 'es' desc limit 1`,
    [CUSTOM_TEMPLATE_NAME],
  );
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  return tpl;
}

/** Todos los grupos de la boda (el filtro de teléfono y bajas se aplica al encolar). */
async function allGroupIds(tx: Tx, weddingId: string) {
  return (await tx.query<{ id: string }>(`select id from public.guest_groups where wedding_id = $1`, [weddingId])).map((r) => r.id);
}

/**
 * Mensaje personalizado por WhatsApp (plantilla `mensaje_personalizado`): el texto lo escribe el staff
 * ({nombre} y {pareja} se reemplazan por grupo) y el enlace de la invitación lo pone siempre la plantilla.
 * `groupIds = "all"` → todos los invitados con teléfono y sin baja.
 */
export async function queueCustomMessage(
  tx: Tx,
  weddingId: string,
  groupIds: string[] | "all",
  message: string,
  scheduledFor: Date | null,
): Promise<{ queued: number; skipped: number; batchId: string | null }> {
  const tpl = await customTemplate(tx);
  const ids = groupIds === "all" ? await allGroupIds(tx, weddingId) : groupIds;
  const groups = await groupsForSend(tx, weddingId, ids);
  const sendable = groups.filter((g) => g.phone_e164 && !g.opted_out_at);
  if (!sendable.length) return { queued: 0, skipped: groups.length, batchId: null };
  const [batch] = await tx.query<{ id: string }>(
    `insert into public.send_batches (wedding_id, template_id, channel, filter, scheduled_for, status, totals, created_by)
     values ($1, $2, 'whatsapp_api', $3::jsonb, $4, 'programado', $5::jsonb, auth.uid()) returning id`,
    [
      weddingId,
      tpl.id,
      pgJson({ groups: groupIds === "all" ? "all" : ids.length, message }),
      scheduledFor,
      pgJson({ queued: sendable.length, skipped: groups.length - sendable.length }),
    ],
  );
  for (const g of sendable) {
    const vars = { groupName: g.display_name, coupleTitle: g.title, link: `${siteUrl}/i/${g.token}` };
    const text = personalize(message, vars);
    // Historial: el texto tal cual se escribió. API: el parámetro sin saltos de línea (regla de Meta).
    const body = renderTemplate(tpl.body_preview, paramsFor(tpl.variables, { ...vars, message: text }));
    const params = paramsFor(tpl.variables, { ...vars, message: toMetaParam(text) });
    await tx.query(
      `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, template_id, batch_id, body, payload, scheduled_for, created_by)
       values ($1, $2, 'saliente', 'whatsapp_api', 'en_cola', $3, $4, $5, $6, $7::jsonb, $8, auth.uid())`,
      [weddingId, g.id, g.phone_e164, tpl.id, batch!.id, body, pgJson({ template: tpl.name, language: tpl.language, params }), scheduledFor],
    );
  }
  return { queued: sendable.length, skipped: groups.length - sendable.length, batchId: batch!.id };
}

/** Plan B del mensaje personalizado: enlaces wa.me con el texto (y el enlace) listos. */
export async function customManualLinks(tx: Tx, weddingId: string, groupIds: string[] | "all", message: string) {
  const tpl = await customTemplate(tx);
  const ids = groupIds === "all" ? await allGroupIds(tx, weddingId) : groupIds;
  const groups = await groupsForSend(tx, weddingId, ids);
  return groups
    .filter((g) => !g.opted_out_at)
    .map((g) => {
      const vars = { groupName: g.display_name, coupleTitle: g.title, link: `${siteUrl}/i/${g.token}` };
      const text = renderTemplate(tpl.body_preview, paramsFor(tpl.variables, { ...vars, message: personalize(message, vars) }));
      return { id: g.id, display_name: g.display_name, phone_e164: g.phone_e164, text, url: g.phone_e164 ? waMeLink(g.phone_e164, text) : null };
    });
}

/** Plan B sin API: enlaces wa.me con el texto listo, uno por grupo. */
export async function manualLinks(tx: Tx, weddingId: string, groupIds: string[], templateId: string) {
  const [tpl] = await tx.query<TemplateRow>(`select id, name, language, purpose::text, body_preview, variables from public.wa_templates where id = $1`, [templateId]);
  if (!tpl) throw new Error("TEMPLATE_NOT_FOUND");
  const groups = await groupsForSend(tx, weddingId, groupIds);
  return groups.map((g) => {
    const text = renderTemplate(tpl.body_preview, paramsFor(tpl.variables, { groupName: g.display_name, coupleTitle: g.title, link: `${siteUrl}/i/${g.token}` }));
    return { id: g.id, display_name: g.display_name, phone_e164: g.phone_e164, text, url: g.phone_e164 ? waMeLink(g.phone_e164, text) : null };
  });
}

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
  await tx.query(`update public.guest_groups set invitation_sent_at = coalesce(invitation_sent_at, now()) where id = $1`, [groupId]);
}

export type SendRow = {
  group_id: string;
  display_name: string;
  phone_e164: string | null;
  opted_out: boolean;
  rsvp: "pendiente" | "confirmado" | "rechazado";
  last_status: string | null;
  last_channel: string | null;
  last_at: Date | null;
  last_error: string | null;
  invitation_sent_at: Date | null;
};

/** Estado de envío por grupo (último mensaje saliente). */
export function sendStatus(tx: Tx, weddingId: string) {
  return tx.query<SendRow>(
    `select g.id as group_id, g.display_name, g.phone_e164, (g.opted_out_at is not null) as opted_out, r.status as rsvp,
            m.status::text as last_status, m.channel::text as last_channel, coalesce(m.read_at, m.delivered_at, m.sent_at, m.created_at) as last_at,
            m.error_detail as last_error, g.invitation_sent_at
     from public.guest_groups g
     join public.rsvps r on r.group_id = g.id
     left join lateral (
       select * from public.messages x where x.group_id = g.id and x.direction = 'saliente' order by x.created_at desc limit 1
     ) m on true
     where g.wedding_id = $1
     order by g.seq`,
    [weddingId],
  );
}
