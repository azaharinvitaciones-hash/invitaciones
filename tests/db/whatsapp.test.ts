/**
 * WhatsApp: cola, recordatorios y webhook. Criterio de aceptación:
 * "Los recordatorios no se envían a quien ya respondió, ni fuera del horario permitido, ni dos veces por la misma regla."
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb, WEDDING_A } from "./harness";

let db: PGlite;
const q = async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;

// Boda A (Bogotá, UTC-5). Fecha límite: 2027-04-01 04:59Z (31 mar 23:59 en Bogotá). Reglas: 7 y 3 días antes.
const AT = (iso: string) => new Date(iso).toISOString();
const IN_WINDOW = AT("2027-03-25T15:00:00Z"); // 10:00 en Bogotá, 7 días antes de la fecha límite
const NIGHT = AT("2027-03-26T03:00:00Z"); // 25 mar, 22:00 en Bogotá (fuera de 09:00–20:00), regla ya vencida

beforeEach(async () => {
  db = await createTestDb();
  await q(`update public.wa_templates set approved_at = now()`);
});

async function counts() {
  return (await q<{ status: string; n: number }>(`select status::text, count(*)::int n from public.reminder_jobs group by 1`)).reduce(
    (acc, r) => ({ ...acc, [r.status]: r.n }),
    {} as Record<string, number>,
  );
}

describe("recordatorios", () => {
  it("se planifican solo para pendientes con teléfono, invitación enviada y sin baja", async () => {
    const pending = (await q<{ n: number }>(`select count(*)::int n from public.rsvps where wedding_id = $1 and status = 'pendiente'`, [WEDDING_A]))[0]!.n;
    await q(`update public.guest_groups set opted_out_at = now() where display_name = 'Familia Pérez'`);
    const planned = (await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [IN_WINDOW]))[0]!.n;
    expect(planned).toBe(pending - 1); // solo la regla de 7 días está vencida; uno se dio de baja
    // Repetir la planificación no duplica (índice único regla+grupo)
    expect((await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [IN_WINDOW]))[0]!.n).toBe(0);
  });

  it("no se envía fuera del horario permitido; sí dentro", async () => {
    await q(`select public.plan_reminder_jobs($1)`, [NIGHT]);
    const atNight = await q(`select * from public.claim_due_reminders($1)`, [NIGHT]);
    expect(atNight).toHaveLength(0);
    expect((await counts()).programado).toBeGreaterThan(0);
    const inWindow = await q(`select * from public.claim_due_reminders($1)`, [IN_WINDOW]);
    expect(inWindow.length).toBe((await counts()).enviando);
  });

  it("respeta la zona horaria del invitado si la tiene", async () => {
    await q(`update public.guest_groups set timezone = 'America/Los_Angeles' where display_name = 'Familia Restrepo'`);
    await q(`select public.plan_reminder_jobs($1)`, [IN_WINDOW]);
    // 15:00Z = 10:00 en Bogotá (dentro) pero 08:00 en Los Ángeles (fuera)
    const claimed = await q<{ display_name: string }>(`select * from public.claim_due_reminders($1)`, [IN_WINDOW]);
    expect(claimed.map((c) => c.display_name)).not.toContain("Familia Restrepo");
  });

  it("no se envía a quien respondió después de planificarse", async () => {
    await q(`select public.plan_reminder_jobs($1)`, [IN_WINDOW]);
    const g = (await q<{ id: string }>(`select id from public.guest_groups where display_name = 'Familia Pérez'`))[0]!.id;
    await q(`update public.rsvps set status = 'rechazado' where group_id = $1`, [g]);
    const claimed = await q<{ group_id: string }>(`select * from public.claim_due_reminders($1)`, [IN_WINDOW]);
    expect(claimed.map((c) => c.group_id)).not.toContain(g);
    const job = (await q<{ status: string }>(`select status::text from public.reminder_jobs where group_id = $1`, [g]))[0]!;
    expect(job.status).toBe("omitido");
  });

  it("nunca dos veces por la misma regla", async () => {
    await q(`select public.plan_reminder_jobs($1)`, [IN_WINDOW]);
    const first = await q<{ job_id: string }>(`select * from public.claim_due_reminders($1)`, [IN_WINDOW]);
    for (const j of first) await q(`select public.complete_reminder($1, $2, 'Recordatorio', null, $3)`, [j.job_id, `wamid.${j.job_id}`, IN_WINDOW]);
    // Más tarde el mismo día y otra planificación: nada nuevo para esa regla
    const later = AT("2027-03-25T20:00:00Z");
    await q(`select public.plan_reminder_jobs($1)`, [later]);
    expect(await q(`select * from public.claim_due_reminders($1)`, [later])).toHaveLength(0);
    const sent = (await q<{ n: number; d: number }>(
      `select count(*)::int n, count(distinct (rule_id, group_id))::int d from public.reminder_jobs where status = 'enviado'`,
    ))[0]!;
    expect(sent.n).toBe(first.length);
    expect(sent.d).toBe(sent.n);
    const msgs = (await q<{ n: number }>(`select count(*)::int n from public.messages where reminder_job_id is not null`))[0]!.n;
    expect(msgs).toBe(first.length);
  });

  it("la regla de 3 días es otro recordatorio (otra regla) y sí se envía", async () => {
    await q(`select public.plan_reminder_jobs($1)`, [IN_WINDOW]);
    for (const j of await q<{ job_id: string }>(`select * from public.claim_due_reminders($1)`, [IN_WINDOW]))
      await q(`select public.complete_reminder($1, $2, 'x', null, $3)`, [j.job_id, `wamid.a.${j.job_id}`, IN_WINDOW]);
    const threeDays = AT("2027-03-29T15:00:00Z");
    expect((await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [threeDays]))[0]!.n).toBeGreaterThan(0);
  });

  it("sin la función en el paquete (Esencial) no se planifica nada", async () => {
    await q(`update public.weddings set plan_id = (select id from public.plans where code = 'esencial') where id = $1`, [WEDDING_A]);
    expect((await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [IN_WINDOW]))[0]!.n).toBe(0);
  });

  it("si falla el envío, reintenta hasta el máximo y luego queda fallido", async () => {
    await q(`select public.plan_reminder_jobs($1)`, [IN_WINDOW]);
    const [j] = await q<{ job_id: string }>(`select * from public.claim_due_reminders($1, 1)`, [IN_WINDOW]);
    await q(`select public.complete_reminder($1, null, null, 'timeout', $2)`, [j!.job_id, IN_WINDOW]);
    const after = (await q<{ status: string }>(`select status::text from public.reminder_jobs where id = $1`, [j!.job_id]))[0]!;
    expect(after.status).toBe("fallido"); // max_attempts = 1 en el seed
  });
});

describe("cola de mensajes y webhook", () => {
  it("la cola entrega cada mensaje una sola vez y marca la invitación como enviada", async () => {
    const g = (await q<{ id: string }>(`select id from public.guest_groups where display_name = 'Familia Herrera Pinto'`))[0]!.id;
    await q(`update public.guest_groups set invitation_sent_at = null where id = $1`, [g]);
    await q(
      `insert into public.messages (wedding_id, group_id, direction, status, phone_e164, template_id, body)
       select $1, g.id, 'saliente', 'en_cola', g.phone_e164, (select id from public.wa_templates where name = 'invitacion_boda'), 'hola' from public.guest_groups g where g.id = $2`,
      [WEDDING_A, g],
    );
    const now = new Date().toISOString();
    const a = await q<{ id: string }>(`select * from public.claim_due_messages($1, 10, true)`, [now]);
    const b = await q(`select * from public.claim_due_messages($1, 10, true)`, [now]);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(0); // bloqueado
    await q(`select public.complete_message($1, 'wamid.TEST1', null, $2)`, [a[0]!.id, now]);
    const m = (await q<{ status: string }>(`select status::text from public.messages where id = $1`, [a[0]!.id]))[0]!;
    expect(m.status).toBe("enviado");
    expect((await q<{ s: string | null }>(`select invitation_sent_at::text s from public.guest_groups where id = $1`, [g]))[0]!.s).not.toBeNull();
  });

  it("los estados del webhook no retroceden", async () => {
    await q(`update public.messages set wa_message_id = 'wamid.X' where id = (select id from public.messages limit 1)`);
    await q(`select public.record_message_status('wamid.X', 'read', now())`);
    await q(`select public.record_message_status('wamid.X', 'delivered', now())`);
    const m = (await q<{ status: string; read_at: string | null }>(`select status::text, read_at::text from public.messages where wa_message_id = 'wamid.X'`))[0]!;
    expect(m.status).toBe("leido");
    expect(m.read_at).not.toBeNull();
  });

  it("mensaje entrante: crea la conversación, es idempotente y procesa la baja", async () => {
    const r1 = (await q<{ r: { matched: boolean; opted_out: boolean } }>(
      `select public.record_inbound_message('+573005550005', 'wamid.IN1', '¿Puedo llevar a mi hijo?', now()) r`,
    ))[0]!.r;
    expect(r1.matched).toBe(true);
    const dup = (await q<{ r: { duplicate: boolean } }>(`select public.record_inbound_message('+573005550005', 'wamid.IN1', 'x', now()) r`))[0]!.r;
    expect(dup.duplicate).toBe(true);
    const thread = (await q<{ unread_count: number }>(`select unread_count from public.inbox_threads where phone_e164 = '+573005550005'`))[0]!;
    expect(thread.unread_count).toBe(1);
    const r2 = (await q<{ r: { opted_out: boolean } }>(`select public.record_inbound_message('+573005550005', 'wamid.IN2', 'BAJA', now()) r`))[0]!.r;
    expect(r2.opted_out).toBe(true);
    const opted = (await q<{ o: string | null }>(`select opted_out_at::text o from public.guest_groups where phone_e164 = '+573005550005'`))[0]!;
    expect(opted.o).not.toBeNull();
  });

  it("estas funciones no están expuestas a la API", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query(`select public.plan_reminder_jobs(now())`);
      }),
    ).rejects.toThrow(/permission denied/);
  });
});
