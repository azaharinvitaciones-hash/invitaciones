/** WhatsApp Cloud API contra la base real (PGlite) con RLS: duplicados, permisos, límite, estados y BAJA. */
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import type { Tx } from "@/lib/db";
import * as queue from "@/lib/whatsapp/queue";
import * as repo from "@/lib/weddings/repo";
import { addMember, as, createTestDb, createUser, WEDDING_A, WEDDING_B } from "./harness";

let db: PGlite;
let staff: string;
let client: string;
let tpl: string;
const q = async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const wrap = (tx: Transaction): Tx => ({ query: async <T,>(t: string, p?: unknown[]) => (await tx.query<T>(t, p)).rows });
const asStaff = <T,>(fn: (tx: Tx) => Promise<T>) => as(db, "authenticated", staff, (tx) => fn(wrap(tx)), { commit: true });
const live = (over: Partial<queue.QueueOptions> = {}): queue.QueueOptions => ({ scheduledFor: null, simulated: false, requestId: randomUUID(), ...over });
const now = () => new Date(Date.now() + 1000).toISOString();

type Msg = { id: string; status: string; error_code: string | null; wa_message_id: string | null; phone_e164: string };
const claim = (limit: number | null = null, at = now(), real = true) => q<Msg>(`select * from public.claim_due_messages($1, 50, $2, $3)`, [at, real, limit]);
const message = async (id: string) => (await q<Msg>(`select id, status::text, error_code, wa_message_id from public.messages where id = $1`, [id]))[0]!;
const sentAt = async (g: string) => (await q<{ s: string | null }>(`select invitation_sent_at::text s from public.guest_groups where id = $1`, [g]))[0]!.s;
const send = (ids: string[], o = live(), wedding = WEDDING_A) => asStaff((tx) => queue.queueInvitations(tx, wedding, ids, tpl, o));

/** Grupos nuevos, con teléfono y aceptación, sin invitar. */
async function groups(n: number, wedding = WEDDING_A, consent = true): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const [g] = await q<{ id: string }>(
      `insert into public.guest_groups (wedding_id, display_name, seats_allocated, phone_e164, wa_consent_at)
       values ($1, $2, 2, $3, case when $4 then now() end) returning id`,
      [wedding, `Grupo ${i}`, `+57310${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`, consent],
    );
    ids.push(g!.id);
  }
  return ids;
}

beforeEach(async () => {
  db = await createTestDb();
  staff = await createUser(db, "s@w.dev", "staff");
  client = await createUser(db, "c@w.dev", "client");
  await addMember(db, WEDDING_A, staff, "staff");
  await addMember(db, WEDDING_A, client, "client");
  await q(`update public.wa_templates set approved_at = now()`);
  tpl = (await q<{ id: string }>(`select id from public.wa_templates where name = 'invitacion_boda'`))[0]!.id;
});

describe("contenido encolado", () => {
  it("lleva nombre, pareja, fecha en español y la ruta real del invitado", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    const [row] = await q<{ token: string; payload: { params: string[]; button: string; template: string } }>(
      `select g.token, m.payload from public.messages m join public.guest_groups g on g.id = m.group_id where m.id = $1`,
      [m!.id],
    );
    expect(row!.payload.template).toBe("invitacion_boda");
    expect(row!.payload.button).toBe(`i/${row!.token}`);
    expect(row!.payload.params).toHaveLength(3);
    expect(row!.payload.params[0]).toBe("Grupo 0");
    expect(row!.payload.params[2]).toMatch(/^\d{1,2} de [a-z]+ de \d{4}$/);
  });
  it("sin aprobación de Meta no se encola nada real, pero sí se puede simular", async () => {
    await q(`update public.wa_templates set approved_at = null`);
    const [g] = await groups(1);
    await expect(send([g!])).rejects.toThrow("TEMPLATE_NOT_APPROVED");
    expect((await send([g!], live({ simulated: true }))).queued).toBe(1);
  });
});

describe("duplicados", () => {
  it("repetir la misma solicitud (doble clic) no crea otro envío", async () => {
    const ids = await groups(2);
    const o = live();
    expect(await send(ids, o)).toMatchObject({ queued: 2, duplicate: false });
    expect(await send(ids, o)).toMatchObject({ queued: 0, duplicate: true });
  });
  it("otra solicitud, un ID repetido o un invitado ya invitado tampoco duplican", async () => {
    const [g] = await groups(1);
    expect((await send([g!, g!])).queued).toBe(1);
    expect(await send([g!])).toMatchObject({ queued: 0, skipped: { already: 1 } });
    const [m] = await claim();
    await q(`select public.complete_message($1, 'wamid.1')`, [m!.id]);
    expect(await sentAt(g!)).not.toBeNull();
    expect(await send([g!])).toMatchObject({ queued: 0, skipped: { already: 1 } });
  });
  it("la restricción vive en la base: dos mensajes con la misma clave no caben", async () => {
    const [g] = await groups(1);
    const ins = () => q(`insert into public.messages (wedding_id, group_id, direction, dedupe_key) values ($1, $2, 'saliente', 'inv:x')`, [WEDDING_A, g]);
    await ins();
    await expect(ins()).rejects.toThrow(/duplicate key/);
  });
  it("un fallo definitivo permite reintentar; uno temporal vuelve solo a la cola con espera", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    await q(`select public.complete_message($1, null, 'Límite', now(), '130429', true)`, [m!.id]);
    expect((await message(m!.id)).status).toBe("en_cola");
    expect(await claim()).toHaveLength(0); // espera
    const [again] = await claim(null, new Date(Date.now() + 5 * 60_000).toISOString());
    expect(again!.id).toBe(m!.id);
    await q(`select public.complete_message($1, null, 'Sin WhatsApp', now(), '131026', false)`, [m!.id]);
    expect((await message(m!.id)).status).toBe("fallido");
    expect((await asStaff((tx) => queue.retryFailed(tx, WEDDING_A, [g!], live()))).queued).toBe(1);
  });
  it("sin respuesta de Meta queda sin confirmar: solo se reenvía si alguien lo decide", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    await q(`select public.complete_message($1, null, 'x', now(), null, false, true)`, [m!.id]);
    expect(await message(m!.id)).toMatchObject({ status: "fallido", error_code: "SIN_CONFIRMAR" });
    expect((await send([g!])).queued).toBe(0);
    expect((await asStaff((tx) => queue.retryFailed(tx, WEDDING_A, [g!], live()))).queued).toBe(0);
    await asStaff((tx) => queue.releaseUncertain(tx, WEDDING_A, g!));
    expect((await asStaff((tx) => queue.retryFailed(tx, WEDDING_A, [g!], live()))).queued).toBe(1);
  });
  it("si el servidor se cayó a mitad de un envío, no se reenvía solo", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    expect(await claim(null, new Date(Date.now() + 10 * 60_000).toISOString())).toHaveLength(0);
    expect((await message(m!.id)).error_code).toBe("SIN_CONFIRMAR");
  });
  it("un mensaje personalizado fallido se reintenta una sola vez", async () => {
    const [g] = await groups(1);
    await asStaff((tx) => queue.queueCustomMessage(tx, WEDDING_A, [g!], "Hola {nombre}", live()));
    const [m] = await claim();
    await q(`select public.complete_message($1, null, 'x', now(), '131026', false)`, [m!.id]);
    expect((await asStaff((tx) => queue.retryFailed(tx, WEDDING_A, [g!], live()))).queued).toBe(1);
    expect((await asStaff((tx) => queue.retryFailed(tx, WEDDING_A, [g!], live()))).queued).toBe(0);
  });
  it("marcarlo como enviado a mano cancela el que estaba en cola", async () => {
    const [g] = await groups(1);
    await send([g!]);
    await asStaff((tx) => queue.markSentManually(tx, WEDDING_A, g!, "hola"));
    expect(await claim()).toHaveLength(0);
    expect(await sentAt(g!)).not.toBeNull();
  });
});

describe("simulación e interruptor", () => {
  it("simular no marca al invitado, no gasta límite y no impide el envío real", async () => {
    const [g] = await groups(1);
    await send([g!], live({ simulated: true }));
    const [m] = await claim(0, now(), false);
    await q(`select public.complete_message($1, 'wamid.mock.1')`, [m!.id]);
    await q(`select public.record_message_status('wamid.mock.1', 'read', now())`);
    expect((await message(m!.id)).status).toBe("leido");
    expect(await sentAt(g!)).toBeNull();
    expect((await q<{ n: number }>(`select public.wa_daily_used() n`))[0]!.n).toBe(0);
    expect((await send([g!])).queued).toBe(1);
  });
  it("con los envíos apagados, los mensajes reales esperan en la cola", async () => {
    await send(await groups(2));
    expect(await claim(null, now(), false)).toHaveLength(0);
    expect(await claim()).toHaveLength(2);
  });
});

describe("límite diario", () => {
  it("cuenta 24 horas móviles y suma todas las bodas; el resto espera", async () => {
    await send(await groups(4));
    await q(`insert into public.messages (wedding_id, group_id, direction, phone_e164, template_id, dedupe_key)
             select $1, g.id, 'saliente', g.phone_e164, $2, 'inv:' || g.id from public.guest_groups g where g.id = any($3::uuid[])`, [WEDDING_B, tpl, `{${(await groups(3, WEDDING_B)).join(",")}}`]);
    const first = await claim(5);
    expect(first).toHaveLength(5);
    expect(await claim(5)).toHaveLength(0);
    for (const m of first) await q(`select public.complete_message($1, $2)`, [m.id, `wamid.${m.id}`]);
    expect(await claim(5)).toHaveLength(0);
    expect(await claim(5, new Date(Date.now() + 25 * 3600_000).toISOString())).toHaveLength(2);
  });
  it("un rechazo inmediato de Meta no gasta cupo", async () => {
    await send(await groups(2));
    const [m] = await claim(1);
    await q(`select public.complete_message($1, null, 'x', now(), '131026', false)`, [m!.id]);
    expect(await claim(1)).toHaveLength(1);
  });
});

describe("permisos y consentimiento", () => {
  it("nadie usa invitados de otra boda, ni el equipo de esta ni la pareja", async () => {
    const [b] = await groups(1, WEDDING_B);
    const r = await send([b!]); // su ID, colado en mi boda
    expect(r.queued).toBe(0);
    await expect(send([b!], live(), WEDDING_B)).rejects.toThrow(/row-level security/);
    expect(await q(`select 1 from public.messages where group_id = $1`, [b])).toHaveLength(0);
    expect(await asStaff((tx) => queue.sendStatus(tx, WEDDING_B))).toHaveLength(0);
    expect(await asStaff((tx) => queue.manualLinks(tx, WEDDING_B, [b!], tpl))).toHaveLength(0);
    expect(await asStaff((tx) => queue.setConsent(tx, WEDDING_B, [b!], false))).toBe(0);
    // Ni insertando directo un mensaje de mi boda con un invitado ajeno
    await expect(
      asStaff((tx) => tx.query(`insert into public.messages (wedding_id, group_id, direction) values ($1, $2, 'saliente')`, [WEDDING_A, b])),
    ).rejects.toThrow(/FORBIDDEN/);
  });
  it("la pareja no puede enviar, registrar aceptación ni aprobar plantillas", async () => {
    const [g] = await groups(1, WEDDING_A, false);
    await q(`update public.weddings set client_can_edit_guests = true where id = $1`, [WEDDING_A]);
    const asClient = <T,>(fn: (tx: Tx) => Promise<T>) => as(db, "authenticated", client, (tx) => fn(wrap(tx)), { commit: true });
    await expect(asClient((tx) => queue.queueInvitations(tx, WEDDING_A, [g!], tpl, live()))).rejects.toThrow();
    await asClient((tx) => queue.setConsent(tx, WEDDING_A, [g!], true));
    expect((await q<{ c: string | null }>(`select wa_consent_at::text c from public.guest_groups where id = $1`, [g]))[0]!.c).toBeNull();
    for (const user of [client, staff]) {
      await as(db, "authenticated", user, (tx) => tx.query(`update public.wa_templates set approved_at = null`), { commit: true });
    }
    expect(await q(`select 1 from public.wa_templates where approved_at is null`)).toHaveLength(0);
  });
  it("sin aceptación no se envía, y retirarla frena lo que estaba en cola", async () => {
    const [g] = await groups(1, WEDDING_A, false);
    expect(await send([g!])).toMatchObject({ queued: 0, skipped: { noConsent: 1 } });
    expect(await asStaff((tx) => queue.setConsent(tx, WEDDING_A, [g!], true))).toBe(1);
    expect((await send([g!])).queued).toBe(1);
    await asStaff((tx) => queue.setConsent(tx, WEDDING_A, [g!], false));
    expect(await claim()).toHaveLength(0);
    expect((await q<{ c: string }>(`select error_code c from public.messages where group_id = $1`, [g]))[0]!.c).toBe("SIN_CONSENTIMIENTO");
  });
  it("cambiar el teléfono exige registrar la aceptación otra vez", async () => {
    const base = { displayName: "Ana", email: "", seats: 1, people: [], tags: [], internalNotes: "" } as unknown as Parameters<typeof repo.saveGroup>[2];
    const consent = async (id: string) => (await q<{ ok: boolean }>(`select wa_consent_at is not null ok from public.guest_groups where id = $1`, [id]))[0]!.ok;
    const id = await asStaff((tx) => repo.saveGroup(tx, WEDDING_A, { ...base, phone: "55 1234 5678", phoneCountry: "MX", waConsent: true }, "CO"));
    expect((await q<{ p: string }>(`select phone_e164 p from public.guest_groups where id = $1`, [id]))[0]!.p).toBe("+525512345678");
    expect(await consent(id)).toBe(true);
    await asStaff((tx) => repo.saveGroup(tx, WEDDING_A, { ...base, id, phone: "+525512345679" }, "CO"));
    expect(await consent(id)).toBe(false);
    await asStaff((tx) => repo.saveGroup(tx, WEDDING_A, { ...base, id, phone: "+525512345670", waConsent: true }, "CO"));
    expect(await consent(id)).toBe(true);
  });
  it("las tablas y funciones internas no están expuestas", async () => {
    for (const sql of [`select * from public.wa_opt_outs`, `select * from public.wa_status_events`, `select public.wa_daily_used(now())`, `select * from public.claim_due_messages(now())`]) {
      await expect(asStaff((tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    }
  });
});

describe("estados del webhook", () => {
  const status = (wa: string, s: string, code: string | null = null, ref: string | null = null) =>
    q(`select public.record_message_status($1, $2, now(), $3, $4, $5)`, [wa, s, code, code && "detalle", ref]);
  async function sent(wa = "wamid.S") {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    await q(`select public.complete_message($1, $2)`, [m!.id, wa]);
    return { g: g!, id: m!.id };
  }

  it("repetidos y desordenados terminan igual", async () => {
    const { id } = await sent();
    for (const s of ["read", "sent", "delivered", "read", "sent"]) await status("wamid.S", s);
    expect((await message(id)).status).toBe("leido");
    expect((await q<{ n: number }>(`select count(*)::int n from public.wa_status_events`))[0]!.n).toBe(3);
  });
  it("un «enviado» tardío no borra un fallo, y el invitado vuelve a pendiente", async () => {
    const { g, id } = await sent();
    await status("wamid.S", "failed", "131026");
    await status("wamid.S", "sent");
    expect(await message(id)).toMatchObject({ status: "fallido", error_code: "131026" });
    expect(await sentAt(g)).toBeNull();
    expect((await send([g])).queued).toBe(1);
  });
  it("un fallo tardío no borra una lectura", async () => {
    const { id } = await sent();
    await status("wamid.S", "read");
    await status("wamid.S", "failed", "131026");
    expect(await message(id)).toMatchObject({ status: "leido", error_code: null });
  });
  it("si el estado llega antes de guardar el ID, no se pierde", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    await status("wamid.E", "delivered");
    await q(`select public.complete_message($1, 'wamid.E')`, [m!.id]);
    expect((await message(m!.id)).status).toBe("entregado");
  });
  it("nuestro ID recupera un envío sin confirmar", async () => {
    const [g] = await groups(1);
    await send([g!]);
    const [m] = await claim();
    await q(`select public.complete_message($1, null, 'x', now(), null, false, true)`, [m!.id]);
    await status("wamid.R", "delivered", null, m!.id);
    expect(await message(m!.id)).toMatchObject({ status: "entregado", error_code: null, wa_message_id: "wamid.R" });
    expect(await sentAt(g!)).not.toBeNull();
  });
});

describe("BAJA y respuestas", () => {
  const inbound = async (phone: string, body: string, wa = `wamid.${randomUUID()}`) =>
    (await q<{ r: Record<string, unknown> }>(`select public.record_inbound_message($1, $2, $3, now()) r`, [phone, wa, body]))[0]!.r;
  const phoneOf = async (g: string) => (await q<{ p: string }>(`select phone_e164 p from public.guest_groups where id = $1`, [g]))[0]!.p;

  it.each(["BAJA", "baja", " Baja. ", "¡BAJA!"])("«%s» bloquea envíos futuros y los que estaban en cola", async (word) => {
    const [g] = await groups(1);
    await send([g!]);
    expect(await inbound(await phoneOf(g!), word)).toMatchObject({ opted_out: true, first_opt_out: true });
    expect(await claim()).toHaveLength(0);
    expect(await send([g!])).toMatchObject({ queued: 0, skipped: { optedOut: 1 } });
  });
  it("mencionar la palabra en una frase no da de baja", async () => {
    const [g] = await groups(1);
    expect(await inbound(await phoneOf(g!), "¿La iglesia queda en la parte baja?")).toMatchObject({ opted_out: false });
  });
  it("vale para todas las bodas, también las que lo agreguen después", async () => {
    await inbound("+573109998877", "BAJA"); // número que aún no está en ninguna boda
    await q(`insert into public.guest_groups (wedding_id, display_name, seats_allocated, phone_e164, wa_consent_at) values ($1, 'Nuevo', 1, '+573109998877', now())`, [WEDDING_B]);
    expect((await q<{ o: boolean }>(`select opted_out_at is not null o from public.guest_groups where phone_e164 = '+573109998877'`))[0]!.o).toBe(true);
  });
  it("reconoce el 521 de México", async () => {
    const [g] = await groups(1);
    await q(`update public.guest_groups set phone_e164 = '+525512345678', wa_consent_at = clock_timestamp() where id = $1`, [g]);
    expect(await inbound("+5215512345678", "Baja")).toMatchObject({ matched: true, group_id: g });
    expect((await send([g!])).skipped.optedOut).toBe(1);
  });
  it("una respuesta se guarda una vez y NO confirma la asistencia", async () => {
    const [g] = await groups(1);
    const phone = await phoneOf(g!);
    await inbound(phone, "Sí, ahí estaremos los dos", "wamid.IN");
    expect(await inbound(phone, "Sí, ahí estaremos los dos", "wamid.IN")).toMatchObject({ duplicate: true });
    expect((await q<{ s: string }>(`select status::text s from public.rsvps where group_id = $1`, [g]))[0]!.s).toBe("pendiente");
    expect((await q<{ u: number }>(`select unread_count u from public.inbox_threads where phone_e164 = $1`, [phone]))[0]!.u).toBe(1);
  });
});

describe("BSUID", () => {
  it("guarda la relación BSUID → teléfono, la actualiza y no la expone", async () => {
    await q(`select public.wa_link_user('CO.1', '+573001111111')`);
    await q(`select public.wa_link_user('CO.1', '+573002222222')`);
    expect((await q<{ p: string }>(`select public.wa_phone_for_user('CO.1') p`))[0]!.p).toBe("+573002222222");
    expect((await q<{ p: string | null }>(`select public.wa_phone_for_user('XX') p`))[0]!.p).toBeNull();
    await expect(asStaff((tx) => tx.query(`select * from public.wa_user_ids`))).rejects.toThrow(/permission denied/);
    await expect(asStaff((tx) => tx.query(`select public.wa_phone_for_user('CO.1')`))).rejects.toThrow(/permission denied/);
  });
});

describe("mensajes sin asignar", () => {
  const store = (wa: string, phone: string | null, user: string | null, body = "Hola") =>
    q(`select public.wa_store_unassigned($1, $2, $3, 'Ana', $4, now())`, [wa, phone, user, body]);
  const idOf = async (wa: string) => (await q<{ id: string }>(`select id from public.wa_unassigned where wa_message_id = $1`, [wa]))[0]!.id;

  it("se guardan una vez y solo el equipo los ve", async () => {
    await store("wamid.U1", null, "CO.9");
    await store("wamid.U1", null, "CO.9");
    expect(await asStaff((tx) => tx.query(`select * from public.wa_unassigned`))).toHaveLength(1);
    const asClient = (sql: string) => as(db, "authenticated", client, (tx) => tx.query(sql));
    expect((await asClient(`select * from public.wa_unassigned`)).rows).toHaveLength(0);
    await expect(asStaff((tx) => tx.query(`insert into public.wa_unassigned (wa_message_id, received_at) values ('x', now())`))).rejects.toThrow(/permission denied/);
  });
  it("al asignarlo pasa a la bandeja de esa boda y aprende el BSUID", async () => {
    const [g] = await groups(1);
    await store("wamid.U2", null, "CO.7", "¿A qué hora es?");
    const id_wamid_U2 = await idOf("wamid.U2");
    await asStaff((tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U2, g]));
    const phone = (await q<{ p: string }>(`select phone_e164 p from public.guest_groups where id = $1`, [g]))[0]!.p;
    expect((await q<{ p: string }>(`select public.wa_phone_for_user('CO.7') p`))[0]!.p).toBe(phone);
    expect(await q(`select 1 from public.messages where wa_message_id = 'wamid.U2' and group_id = $1 and direction = 'entrante'`, [g])).toHaveLength(1);
    expect(await q(`select 1 from public.inbox_threads where group_id = $1`, [g])).toHaveLength(1);
    await expect(asStaff((tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U2, g]))).rejects.toThrow(/UNASSIGNED_NOT_FOUND/);
  });
  it("no se puede asignar a un invitado de otra boda ni a otro número", async () => {
    const [b] = await groups(1, WEDDING_B);
    const [a] = await groups(1);
    await store("wamid.U3", null, "CO.3");
    const id_wamid_U3 = await idOf("wamid.U3");
    await expect(asStaff((tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U3, b]))).rejects.toThrow(/FORBIDDEN/);
    await store("wamid.U4", "+573209999999", null);
    const id_wamid_U4 = await idOf("wamid.U4");
    await expect(asStaff((tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U4, a]))).rejects.toThrow(/PHONE_MISMATCH/);
    await expect(as(db, "authenticated", client, (tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U3, a]))).rejects.toThrow(/FORBIDDEN/);
  });
  it("una BAJA asignada bloquea al invitado", async () => {
    const [g] = await groups(1);
    await store("wamid.U5", null, "CO.5", "Baja");
    const id_wamid_U5 = await idOf("wamid.U5");
    await asStaff((tx) => tx.query(`select public.wa_assign_unassigned($1, $2)`, [id_wamid_U5, g]));
    expect(await send([g!])).toMatchObject({ queued: 0, skipped: { optedOut: 1 } });
  });
  it("descartar exige ser del equipo", async () => {
    await store("wamid.U6", null, "CO.6");
    const id_wamid_U6 = await idOf("wamid.U6");
    await expect(as(db, "authenticated", client, (tx) => tx.query(`select public.wa_discard_unassigned($1)`, [id_wamid_U6]))).rejects.toThrow(/FORBIDDEN/);
    await asStaff((tx) => tx.query(`select public.wa_discard_unassigned($1)`, [id_wamid_U6]));
    expect(await asStaff((tx) => tx.query(`select * from public.wa_unassigned where resolved_at is null`))).toHaveLength(0);
  });
});

describe("recordatorios", () => {
  it("apagados mientras la plantilla no esté aprobada", async () => {
    const at = "2027-03-25T15:00:00Z";
    await q(`update public.wa_templates set approved_at = null where purpose = 'recordatorio'`);
    expect((await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [at]))[0]!.n).toBe(0);
    await q(`update public.wa_templates set approved_at = now() where purpose = 'recordatorio'`);
    expect((await q<{ n: number }>(`select public.plan_reminder_jobs($1) n`, [at]))[0]!.n).toBeGreaterThan(0);
    expect(await q(`select * from public.claim_due_reminders($1, 50, 3)`, [at])).toHaveLength(3);
    expect(await q(`select * from public.claim_due_reminders($1, 50, 3)`, [at])).toHaveLength(0);
  });
});
