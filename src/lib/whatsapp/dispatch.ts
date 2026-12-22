import "server-only";
import { asSystem } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { formatShortDate } from "@/invitation/format";
import { sendMode, whatsappConfig } from "./config";
import { getProvider, type SendResult } from "./provider";
import { buttonFor, paramsFor, renderTemplate } from "./templates";
import type { InboundEvent, StatusEvent } from "./webhook";

/** Lotes pequeños: lo que no alcance a salir queda en la cola para la siguiente pasada. */
const BATCH = 8;
const CONCURRENCY = 4;
/** Se deja de tomar lotes a los 12 s: el último (2 rondas × 15 s de espera máxima) cabe en maxDuration = 60. */
const TIME_BUDGET_MS = 12_000;

/** Ejecuta tareas con concurrencia limitada (no saturar la API de Meta). */
async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]!);
    }),
  );
}

type QueuedPayload = { template: string; language: string; params: string[]; button?: string | null };
type Claimed = { id: string; phone_e164: string | null; payload: QueuedPayload | null; simulated: boolean };
const noPayload: SendResult = { ok: false, error: "El mensaje no tiene teléfono o plantilla.", code: "DATOS", retryable: false, uncertain: false };

/** Envía los mensajes en cola cuya hora ya llegó. El límite diario, las bajas y el bloqueo se resuelven en SQL. */
export async function dispatchQueue(now = new Date()): Promise<{ sent: number; failed: number }> {
  const started = Date.now();
  const live = sendMode() === "live";
  let sent = 0;
  let failed = 0;
  while (Date.now() - started < TIME_BUDGET_MS) {
    const claimed = await asSystem((tx) =>
      tx.query<Claimed>(`select id, phone_e164, payload, simulated from public.claim_due_messages($1, $2, $3, $4)`, [
        now,
        BATCH,
        live,
        whatsappConfig().dailyLimit,
      ]),
    );
    if (!claimed.length) break;
    await pool(claimed, CONCURRENCY, async (m) => {
      const res =
        m.phone_e164 && m.payload
          ? await (await getProvider(m.simulated ? "mock" : "meta")).sendTemplate({ ...m.payload, to: m.phone_e164, ref: m.id })
          : noPayload;
      if (res.ok) sent++;
      else failed++;
      await asSystem((tx) =>
        tx.query(`select public.complete_message($1, $2, $3, $4, $5, $6, $7)`, [
          m.id,
          res.ok ? res.waId : null,
          res.ok ? null : res.error,
          new Date(),
          res.ok ? null : res.code,
          res.ok ? false : res.retryable,
          res.ok ? false : res.uncertain,
        ]),
      );
    });
  }
  return { sent, failed };
}

/**
 * Planifica y envía los recordatorios a quienes no han respondido. Apagados mientras no haya envíos reales
 * activos Y una plantilla de recordatorio marcada como aprobada (esto último lo exige el SQL).
 */
export async function runReminders(now = new Date()): Promise<{ planned: number; sent: number; failed: number }> {
  if (sendMode() !== "live") return { planned: 0, sent: 0, failed: 0 };
  const provider = await getProvider("meta");
  const { planned, due, templates } = await asSystem(async (tx) => {
    const [p] = await tx.query<{ n: number }>(`select public.plan_reminder_jobs($1) as n`, [now]);
    const due = await tx.query<{
      job_id: string;
      template_id: string;
      phone_e164: string;
      token: string;
      display_name: string;
      couple_title: string;
      rsvp_deadline: Date;
      timezone: string;
    }>(`select * from public.claim_due_reminders($1, $2, $3)`, [now, BATCH, whatsappConfig().dailyLimit]);
    const templates = await tx.query<{ id: string; name: string; language: string; body_preview: string; variables: string[]; button_variable: string | null }>(
      `select id, name, language, body_preview, variables, button_variable from public.wa_templates
       where purpose = 'recordatorio' and is_active and approved_at is not null`,
    );
    return { planned: p?.n ?? 0, due, templates };
  });
  let sent = 0;
  let failed = 0;
  await pool(due, CONCURRENCY, async (j) => {
    const tpl = templates.find((t) => t.id === j.template_id);
    let body: string | null = null;
    let res: SendResult = noPayload;
    if (tpl) {
      const vars = {
        groupName: j.display_name,
        coupleTitle: j.couple_title,
        deadline: formatShortDate(new Date(j.rsvp_deadline).toISOString(), j.timezone, tpl.language),
        link: `${siteUrl}/i/${j.token}`,
        path: `i/${j.token}`,
      };
      const params = paramsFor(tpl.variables, vars);
      body = renderTemplate(tpl.body_preview, params);
      res = await provider.sendTemplate({ to: j.phone_e164, template: tpl.name, language: tpl.language, params, button: buttonFor(tpl.button_variable, vars) });
    }
    if (res.ok) sent++;
    else failed++;
    await asSystem((tx) =>
      tx.query(`select public.complete_reminder($1, $2, $3, $4, $5, $6, $7)`, [
        j.job_id,
        res.ok ? res.waId : null,
        body,
        res.ok ? null : res.error,
        new Date(),
        res.ok ? false : res.retryable,
        res.ok ? false : res.uncertain,
      ]),
    );
  });
  return { planned, sent, failed };
}

/** Estados que llegan por el webhook (o simulados). Repetidos y desordenados: los resuelve el SQL. */
export async function recordStatusEvents(events: StatusEvent[]): Promise<void> {
  if (!events.length) return;
  await asSystem(async (tx) => {
    for (const e of events) {
      if (e.recipientPhone && e.recipientUserId) await tx.query(`select public.wa_link_user($1, $2)`, [e.recipientUserId, e.recipientPhone]);
      await tx.query(`select public.record_message_status($1, $2, $3, $4, $5, $6)`, [
        e.waId,
        e.status,
        e.at,
        e.errorCode ?? null,
        e.errorDetail ?? null,
        e.ref ?? null,
      ]);
    }
  });
}

export const OPT_OUT_REPLY = "Listo. No te enviaremos más mensajes. ¡Gracias!";

/** Mensajes entrantes: bandeja y bajas. Nunca cambian la confirmación de asistencia. */
export async function recordInboundEvents(events: InboundEvent[]): Promise<void> {
  for (const raw of events) {
    // Meta puede mandar solo el BSUID: se recupera el teléfono con lo que ya sabemos de esa persona.
    const phone = await asSystem(async (tx) => {
      if (raw.phone && raw.userId) await tx.query(`select public.wa_link_user($1, $2)`, [raw.userId, raw.phone]);
      if (raw.phone || !raw.userId) return raw.phone;
      return (await tx.query<{ p: string | null }>(`select public.wa_phone_for_user($1) as p`, [raw.userId]))[0]?.p ?? null;
    });
    const storeUnassigned = (p: string | null) =>
      asSystem((tx) =>
        tx.query(`select public.wa_store_unassigned($1, $2, $3, $4, $5, $6, $7::jsonb)`, [
          raw.waId,
          p,
          raw.userId,
          raw.name,
          raw.body,
          raw.at,
          JSON.stringify(raw.payload ?? null),
        ]),
      );
    if (!phone) {
      // Sin datos personales en el log. El equipo lo ve en «Sin asignar».
      console.warn("[webhook:whatsapp] mensaje sin teléfono y de un usuario aún desconocido: queda en «Sin asignar»");
      await storeUnassigned(null);
      continue;
    }
    const e = { ...raw, phone };
    const [r] = await asSystem((tx) =>
      tx.query<{ r: { matched: boolean; first_opt_out?: boolean; duplicate?: boolean } }>(
        `select public.record_inbound_message($1, $2, $3, $4, $5::jsonb) as r`,
        [e.phone, e.waId, e.body, e.at, JSON.stringify(e.payload ?? null)],
      ),
    );
    if (!r?.r.matched) {
      console.warn("[webhook:whatsapp] mensaje de un número que no es invitado de ninguna boda: queda en «Sin asignar»");
      await storeUnassigned(phone);
    }
    if (!r?.r.first_opt_out || r.r.duplicate || !r.r.matched) continue;
    const mode = sendMode();
    if (mode === "misconfigured") continue;
    const sent = await (await getProvider(mode === "live" ? "meta" : "mock")).sendText({ to: e.phone, body: OPT_OUT_REPLY });
    if (!sent.ok) continue;
    // Queda en la conversación (bandeja) y en el historial del grupo.
    await asSystem((tx) =>
      tx.query(
        `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, sent_at, simulated)
         select m.wedding_id, m.group_id, 'saliente', 'whatsapp_api', 'enviado', m.phone_e164, $2, $3, now(), $4
         from public.messages m where m.wa_message_id = $1`,
        [e.waId, sent.waId, OPT_OUT_REPLY, mode !== "live"],
      ),
    );
  }
}

/** Una pasada completa del programador (cron). */
export async function tick(now = new Date()) {
  const started = Date.now();
  const queue = await dispatchQueue(now);
  // Si la cola consumió el tiempo, los recordatorios salen en la próxima pasada.
  const reminders = Date.now() - started < TIME_BUDGET_MS ? await runReminders(now) : { planned: 0, sent: 0, failed: 0 };
  return { queue, reminders, at: now.toISOString() };
}
