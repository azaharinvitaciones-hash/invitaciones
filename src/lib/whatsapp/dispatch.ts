import "server-only";
import { asSystem } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { formatShortDate } from "@/invitation/format";
import { getProvider } from "./provider";
import { paramsFor, renderTemplate } from "./templates";
import type { InboundEvent, StatusEvent } from "./webhook";

/** Ejecuta tareas con concurrencia limitada (no saturar la API de Meta). */
async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]!);
    }),
  );
}

type QueuedPayload = { template: string; language: string; params: string[] };

/** Envía los mensajes en cola (invitaciones y otros) cuya hora ya llegó. */
export async function dispatchQueue(now = new Date(), limit = 200): Promise<{ sent: number; failed: number }> {
  const provider = await getProvider();
  const claimed = await asSystem((tx) =>
    tx.query<{ id: string; phone_e164: string | null; payload: QueuedPayload | null }>(
      `select id, phone_e164, payload from public.claim_due_messages($1, $2)`,
      [now, limit],
    ),
  );
  let sent = 0;
  let failed = 0;
  await pool(claimed, 8, async (m) => {
    const res =
      m.phone_e164 && m.payload
        ? await provider.sendTemplate({ to: m.phone_e164, template: m.payload.template, language: m.payload.language, params: m.payload.params })
        : ({ ok: false, error: "Sin teléfono o sin plantilla", retryable: false } as const);
    if (res.ok) sent++;
    else failed++;
    await asSystem((tx) =>
      tx.query(`select public.complete_message($1, $2, $3, $4)`, [m.id, res.ok ? res.waId : null, res.ok ? null : res.error, new Date()]),
    );
  });
  return { sent, failed };
}

/** Planifica y envía los recordatorios a pendientes (ventana horaria y unicidad: en SQL). */
export async function runReminders(now = new Date(), limit = 200): Promise<{ planned: number; sent: number; failed: number }> {
  const provider = await getProvider();
  const { planned, due, templates } = await asSystem(async (tx) => {
    const [p] = await tx.query<{ n: number }>(`select public.plan_reminder_jobs($1) as n`, [now]);
    const due = await tx.query<{
      job_id: string;
      template_id: string | null;
      phone_e164: string;
      token: string;
      display_name: string;
      couple_title: string;
      rsvp_deadline: Date;
      timezone: string;
      language: string;
    }>(`select * from public.claim_due_reminders($1, $2)`, [now, limit]);
    const templates = await tx.query<{ id: string; name: string; language: string; body_preview: string; variables: string[] }>(
      `select id, name, language, body_preview, variables from public.wa_templates where purpose = 'recordatorio' and is_active`,
    );
    return { planned: p?.n ?? 0, due, templates };
  });
  let sent = 0;
  let failed = 0;
  await pool(due, 8, async (j) => {
    const tpl = templates.find((t) => t.id === j.template_id) ?? templates.find((t) => t.language === j.language) ?? templates[0];
    let waId: string | null = null;
    let error: string | null = null;
    let body: string | null = null;
    if (!tpl) error = "No hay plantilla de recordatorio activa";
    else {
      const params = paramsFor(tpl.variables, {
        groupName: j.display_name,
        coupleTitle: j.couple_title,
        deadline: formatShortDate(new Date(j.rsvp_deadline).toISOString(), j.timezone, j.language),
        link: `${siteUrl}/i/${j.token}`,
      });
      body = renderTemplate(tpl.body_preview, params);
      const res = await provider.sendTemplate({ to: j.phone_e164, template: tpl.name, language: tpl.language, params });
      if (res.ok) waId = res.waId;
      else error = res.error;
    }
    if (error) failed++;
    else sent++;
    await asSystem((tx) => tx.query(`select public.complete_reminder($1, $2, $3, $4, $5)`, [j.job_id, waId, body, error, new Date()]));
  });
  return { planned, sent, failed };
}

/** Estados que llegan por el webhook (o simulados por el proveedor de prueba). */
export async function recordStatusEvents(events: StatusEvent[]): Promise<void> {
  if (!events.length) return;
  await asSystem(async (tx) => {
    for (const e of events) {
      await tx.query(`select public.record_message_status($1, $2, $3, $4, $5)`, [e.waId, e.status, e.at, e.errorCode ?? null, e.errorDetail ?? null]);
    }
  });
}

/** Mensajes entrantes: bandeja (Concierge) y bajas. Confirma la baja por WhatsApp. */
export async function recordInboundEvents(events: InboundEvent[]): Promise<void> {
  for (const e of events) {
    const [r] = await asSystem((tx) =>
      tx.query<{ r: { matched: boolean; opted_out?: boolean; duplicate?: boolean } }>(
        `select public.record_inbound_message($1, $2, $3, $4, $5::jsonb) as r`,
        [e.phone, e.waId, e.body, e.at, JSON.stringify(e.payload ?? null)],
      ),
    );
    if (r?.r.opted_out && !r.r.duplicate) {
      const body = "Listo. No te enviaremos más recordatorios. ¡Gracias!";
      const provider = await getProvider();
      const sent = await provider.sendText({ to: e.phone, body }).catch(() => null);
      if (sent?.ok) {
        // Queda en la conversación (bandeja) y en el historial del grupo.
        await asSystem((tx) =>
          tx.query(
            `insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, wa_message_id, body, sent_at)
             select m.wedding_id, m.group_id, 'saliente', 'whatsapp_api', 'enviado', m.phone_e164, $2, $3, now()
             from public.messages m where m.wa_message_id = $1`,
            [e.waId, sent.waId, body],
          ),
        );
      }
    }
  }
}

/** Una pasada completa del programador (cron). */
export async function tick(now = new Date()) {
  const queue = await dispatchQueue(now);
  const reminders = await runReminders(now);
  return { queue, reminders, at: now.toISOString() };
}
