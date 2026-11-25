/**
 * RSVP del invitado. Criterio de aceptación:
 * "Un invitado no puede confirmar más personas que sus cupos, ni siquiera manipulando la petición".
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { as, createTestDb, WEDDING_A } from "./harness";

let db: PGlite;
let token4: string;      // grupo con 4 cupos, pendiente
let groupId4: string;
let tokenOther: string;  // otro grupo
let otherGuestId: string;

type Invitation = {
  closed: boolean;
  group: { seats_allocated: number; guests: { id: string; full_name: string; menu_choice: string | null }[] };
  rsvp: { status: string; attending_count: number; can_edit: boolean };
  pass_code: string | null;
};

beforeAll(async () => {
  db = await createTestDb();
  const g = await db.query<{ id: string; token: string }>(
    `select id, token from public.guest_groups where wedding_id = $1 and display_name = 'Familia Pérez'`,
    [WEDDING_A],
  );
  token4 = g.rows[0]!.token;
  groupId4 = g.rows[0]!.id;
  const o = await db.query<{ token: string; guest_id: string }>(
    `select gg.token, x.id as guest_id from public.guest_groups gg join public.guests x on x.group_id = gg.id
     where gg.display_name = 'Camilo Vargas'`,
  );
  tokenOther = o.rows[0]!.token;
  otherGuestId = o.rows[0]!.guest_id;
});

const people = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ full_name: `Persona ${i + 1}`, menu_choice: "Res", allergies: i === 0 ? "Maní" : null }));

async function submit(tx: Transaction, token: string, payload: unknown) {
  const r = await tx.query<{ r: Invitation }>(`select public.submit_rsvp($1, $2::jsonb, 'iphash') as r`, [token, JSON.stringify(payload)]);
  return r.rows[0]!.r;
}

describe("get_invitation", () => {
  it("token inválido devuelve null", async () => {
    const r = await as(db, "anon", null, async (tx) =>
      (await tx.query<{ r: unknown }>(`select public.get_invitation('noexiste-noexiste-noexiste') r`)).rows[0]!.r,
    );
    expect(r).toBeNull();
  });

  it("devuelve el grupo sin pase mientras está pendiente", async () => {
    const r = await as(db, "anon", null, async (tx) =>
      (await tx.query<{ r: Invitation }>(`select public.get_invitation($1) r`, [token4])).rows[0]!.r,
    );
    expect(r.closed).toBe(false);
    expect(r.group.seats_allocated).toBe(4);
    expect(r.rsvp.status).toBe("pendiente");
    expect(r.rsvp.can_edit).toBe(true);
    expect(r.pass_code).toBeNull();
  });
});

describe("submit_rsvp", () => {
  it("confirma con 3 acompañantes y entrega pase", async () => {
    const r = await as(db, "anon", null, (tx) => submit(tx, token4, { attending: true, people: people(4), message: "¡Felicidades!" }));
    expect(r.rsvp.status).toBe("confirmado");
    expect(r.rsvp.attending_count).toBe(4);
    expect(r.group.guests).toHaveLength(4);
    expect(r.pass_code).toMatch(/^[A-Za-z0-9_-]{24}$/);
  });

  it("rechaza más personas que cupos", async () => {
    await expect(
      as(db, "anon", null, (tx) => submit(tx, token4, { attending: true, people: people(5) })),
    ).rejects.toThrow(/SEATS_EXCEEDED/);
  });

  it("rechaza confirmar sin personas o con nombre vacío", async () => {
    await expect(as(db, "anon", null, (tx) => submit(tx, token4, { attending: true, people: [] }))).rejects.toThrow(/INVALID_PAYLOAD/);
    await expect(
      as(db, "anon", null, (tx) => submit(tx, token4, { attending: true, people: [{ full_name: "  " }] })),
    ).rejects.toThrow(/INVALID_PAYLOAD/);
  });

  it("rechaza payloads malformados", async () => {
    await expect(as(db, "anon", null, (tx) => submit(tx, token4, { attending: "sí" }))).rejects.toThrow(/INVALID_PAYLOAD/);
    await expect(as(db, "anon", null, (tx) => submit(tx, token4, { attending: true, people: "4" }))).rejects.toThrow(/INVALID_PAYLOAD/);
  });

  it("el invitado no puede escribir las tablas directamente", async () => {
    await expect(
      as(db, "anon", null, (tx) => tx.query(`update public.rsvps set attending_count = 50 where group_id = $1`, [groupId4])),
    ).rejects.toThrow(/permission denied/);
  });

  it("ni siquiera el superusuario puede superar los cupos (trigger)", async () => {
    await expect(
      db.query(`update public.rsvps set status = 'confirmado', attending_count = 5 where group_id = $1`, [groupId4]),
    ).rejects.toThrow(/SEATS_EXCEEDED/);
  });

  it("modificar la respuesta borra las personas sobrantes y guarda historial", async () => {
    const r = await as(db, "anon", null, async (tx) => {
      const first = await submit(tx, token4, { attending: true, people: people(4) });
      const keep = first.group.guests.slice(0, 2).map((g) => ({ id: g.id, full_name: g.full_name }));
      const second = await submit(tx, token4, { attending: true, people: keep });
      await tx.exec("reset role");
      const h = await tx.query<{ n: number }>(`select count(*)::int n from public.rsvp_history where group_id = $1`, [groupId4]);
      const g = await tx.query<{ n: number }>(`select count(*)::int n from public.guests where group_id = $1`, [groupId4]);
      return { second, history: h.rows[0]!.n, guests: g.rows[0]!.n, keptIds: keep.map((k) => k.id) };
    });
    expect(r.second.rsvp.attending_count).toBe(2);
    expect(r.second.group.guests.map((g) => g.id)).toEqual(r.keptIds);
    expect(r.guests).toBe(2);
    expect(r.history).toBe(2);
  });

  it("no puede tocar personas de otro grupo usando su id", async () => {
    const name = await as(db, "anon", null, async (tx) => {
      await submit(tx, token4, { attending: true, people: [{ id: otherGuestId, full_name: "Hackeado" }] });
      await tx.exec("reset role");
      return (await tx.query<{ full_name: string }>(`select full_name from public.guests where id = $1`, [otherGuestId])).rows[0]!.full_name;
    });
    expect(name).toBe("Camilo Vargas");
    expect(tokenOther).toBeTruthy();
  });

  it("declinar deja 0 asistentes", async () => {
    const r = await as(db, "anon", null, (tx) => submit(tx, token4, { attending: false, message: "No podremos" }));
    expect(r.rsvp.status).toBe("rechazado");
    expect(r.rsvp.attending_count).toBe(0);
    expect(r.pass_code).toBeNull();
  });

  it("sin la feature de menú, el menú y las alergias se descartan", async () => {
    const r = await as(db, "anon", null, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set feature_overrides = '{"menu_allergies": false}' where id = $1`, [WEDDING_A]);
      await tx.exec("set local role anon");
      return submit(tx, token4, { attending: true, people: people(2) });
    });
    expect(r.group.guests.every((g) => g.menu_choice === null)).toBe(true);
  });

  it("después de la fecha límite queda en solo lectura", async () => {
    const r = await as(db, "anon", null, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set rsvp_deadline = now() - interval '1 day' where id = $1`, [WEDDING_A]);
      await tx.exec("set local role anon");
      const inv = (await tx.query<{ r: Invitation & { wedding: { couple_contact_phone: string } } }>(`select public.get_invitation($1) r`, [token4])).rows[0]!.r;
      let error = "";
      try {
        await submit(tx, token4, { attending: false });
      } catch (e) {
        error = (e as Error).message;
      }
      return { inv, error };
    });
    expect(r.inv.rsvp.can_edit).toBe(false);
    expect(r.inv.wedding.couple_contact_phone).toBe("+573005550000");
    expect(r.error).toMatch(/RSVP_CLOSED/);
  });

  it("invitación vencida muestra cierre y no acepta respuestas", async () => {
    const r = await as(db, "anon", null, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set online_until = now() - interval '1 day' where id = $1`, [WEDDING_A]);
      await tx.exec("set local role anon");
      return (await tx.query<{ r: Invitation & { group?: unknown } }>(`select public.get_invitation($1) r`, [token4])).rows[0]!.r;
    });
    expect(r.closed).toBe(true);
    expect(r.group).toBeUndefined();
  });

  it("limita los intentos por grupo", async () => {
    const error = await as(db, "anon", null, async (tx) => {
      for (let i = 0; i < 12; i++) await submit(tx, token4, { attending: false });
      try {
        await submit(tx, token4, { attending: false });
        return "";
      } catch (e) {
        return (e as Error).message;
      }
    });
    expect(error).toMatch(/RATE_LIMITED/);
  });
});

describe("record_invitation_view", () => {
  it("registra la apertura una vez cada 30 minutos", async () => {
    const r = await as(db, "anon", null, async (tx) => {
      await tx.query(`select public.record_invitation_view($1, 'mobile')`, [token4]);
      await tx.query(`select public.record_invitation_view($1, 'mobile')`, [token4]);
      await tx.exec("reset role");
      const v = await tx.query<{ n: number }>(`select count(*)::int n from public.invitation_views where group_id = $1`, [groupId4]);
      return v.rows[0]!.n;
    });
    // 1 apertura del seed (Familia Pérez estaba abierta) + 1 nueva
    expect(r).toBe(2);
  });
});
