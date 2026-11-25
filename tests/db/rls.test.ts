/**
 * Aislamiento y permisos (RLS). Criterio de aceptación:
 * "Una pareja nunca puede ver datos de otra boda".
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { addMember, as, createTestDb, createUser, WEDDING_A, WEDDING_B, WEDDING_DEMO } from "./harness";

const WEDDING_SCOPED_TABLES = [
  "venues", "seating_tables", "guest_groups", "guests", "rsvps", "rsvp_history", "invitation_views",
  "send_batches", "reminder_rules", "messages", "reminder_jobs", "inbox_threads", "change_requests",
  "design_approvals", "photos", "checkins", "wedding_members", "wedding_addons",
];

let db: PGlite;
const u = {} as Record<"admin" | "staffA" | "staffFree" | "clientA1" | "clientA2" | "clientB", string>;

beforeAll(async () => {
  db = await createTestDb();
  u.admin = await createUser(db, "admin@test.dev", "super_admin");
  u.staffA = await createUser(db, "staff-a@test.dev", "staff");
  u.staffFree = await createUser(db, "staff-libre@test.dev", "staff");
  u.clientA1 = await createUser(db, "valentina@test.dev", "client");
  u.clientA2 = await createUser(db, "andres@test.dev", "client");
  u.clientB = await createUser(db, "mariana@test.dev", "client");
  await addMember(db, WEDDING_A, u.staffA, "staff");
  await addMember(db, WEDDING_A, u.clientA1, "client");
  await addMember(db, WEDDING_A, u.clientA2, "client");
  await addMember(db, WEDDING_B, u.clientB, "client");
  // Datos sensibles en B para comprobar que no se filtran
  await db.exec(`
    insert into public.messages (wedding_id, direction, status, phone_e164, body)
    values ('${WEDDING_B}', 'entrante', 'recibido', '+5215555500001', 'Hola, ¿puedo llevar a mi primo?');
    insert into public.change_requests (wedding_id, type, title) values ('${WEDDING_B}', 'diseno', 'Cambiar color');
    insert into public.wedding_payments (wedding_id, amount_usd, status) values ('${WEDDING_B}', 179, 'pagado');
  `);
});

async function count(tx: { query: PGlite["query"] }, table: string, weddingId: string) {
  const r = await tx.query<{ n: number }>(
    `select count(*)::int as n from public.${table} where wedding_id = $1`,
    [weddingId],
  );
  return r.rows[0]!.n;
}

describe("aislamiento entre bodas", () => {
  it("la pareja A solo ve su boda", async () => {
    const rows = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query<{ id: string }>(`select id from public.weddings`)).rows,
    );
    expect(rows.map((r) => r.id)).toEqual([WEDDING_A]);
  });

  it.each(WEDDING_SCOPED_TABLES)("la pareja A no ve filas de la boda B en %s", async (table) => {
    const n = await as(db, "authenticated", u.clientA1, (tx) => count(tx, table, WEDDING_B));
    expect(n).toBe(0);
  });

  it.each(WEDDING_SCOPED_TABLES)("la pareja B no ve filas de la boda A en %s", async (table) => {
    const n = await as(db, "authenticated", u.clientB, (tx) => count(tx, table, WEDDING_A));
    expect(n).toBe(0);
  });

  it("la pareja A sí ve sus 40 grupos", async () => {
    const n = await as(db, "authenticated", u.clientA1, (tx) => count(tx, "guest_groups", WEDDING_A));
    expect(n).toBe(40);
  });

  it("la pareja no puede consultar por id una boda ajena", async () => {
    const rows = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query(`select * from public.weddings where id = $1`, [WEDDING_B])).rows,
    );
    expect(rows).toHaveLength(0);
  });

  it("la pareja ve a su coequipero pero no a la pareja de otra boda", async () => {
    const ids = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query<{ id: string }>(`select id from public.profiles`)).rows.map((r) => r.id),
    );
    expect(ids).toContain(u.clientA2);
    expect(ids).not.toContain(u.clientB);
  });
});

describe("invitado anónimo", () => {
  it.each(["guest_groups", "guests", "rsvps", "weddings", "messages", "audit_log"])(
    "no puede leer %s directamente",
    async (table) => {
      await expect(
        as(db, "anon", null, (tx) => tx.query(`select * from public.${table} limit 1`)),
      ).rejects.toThrow(/permission denied/);
    },
  );

  it("puede leer el catálogo público", async () => {
    const n = await as(db, "anon", null, async (tx) =>
      (await tx.query<{ n: number }>(`select count(*)::int n from public.plans`)).rows[0]!.n,
    );
    expect(n).toBe(3);
  });
});

describe("permisos de la pareja", () => {
  it("no crea invitados si el interruptor está apagado", async () => {
    await expect(
      as(db, "authenticated", u.clientA1, (tx) =>
        tx.query(`insert into public.guest_groups (wedding_id, display_name, seats_allocated) values ($1, 'Nuevo', 2)`, [WEDDING_A]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("no edita invitados si el interruptor está apagado", async () => {
    const affected = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query(`update public.guest_groups set display_name = 'X' where wedding_id = $1`, [WEDDING_A])).affectedRows,
    );
    expect(affected).toBe(0);
  });

  it("con el interruptor activo crea y edita, queda auditado, pero no borra", async () => {
    await db.query(`update public.weddings set client_can_edit_guests = true where id = $1`, [WEDDING_A]);
    try {
      const result = await as(db, "authenticated", u.clientA1, async (tx) => {
        const ins = await tx.query<{ id: string; source: string }>(
          `insert into public.guest_groups (wedding_id, display_name, seats_allocated) values ($1, 'Amigos del gym', 2) returning id, source`,
          [WEDDING_A],
        );
        const id = ins.rows[0]!.id;
        await tx.query(`update public.guest_groups set seats_allocated = 3 where id = $1`, [id]);
        const del = await tx.query(`delete from public.guest_groups where id = $1`, [id]);
        // Leemos la auditoría como superusuario dentro de la misma transacción
        await tx.exec(`reset role`);
        const audit = await tx.query<{ actor_type: string; actor_id: string; action: string }>(
          `select actor_type, actor_id, action from public.audit_log where entity = 'guest_groups' and entity_id = $1 order by id`,
          [id],
        );
        return { source: ins.rows[0]!.source, deleted: del.affectedRows, audit: audit.rows };
      });
      expect(result.source).toBe("client");
      expect(result.deleted).toBe(0);
      expect(result.audit.map((a) => a.action)).toEqual(["insert", "update"]);
      expect(result.audit.every((a) => a.actor_type === "user" && a.actor_id === u.clientA1)).toBe(true);
    } finally {
      await db.query(`update public.weddings set client_can_edit_guests = false where id = $1`, [WEDDING_A]);
    }
  });

  it("no modifica la boda (paquete, features ni contenido)", async () => {
    const affected = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query(`update public.weddings set content = '{}'::jsonb where id = $1`, [WEDDING_A])).affectedRows,
    );
    expect(affected).toBe(0);
  });

  it("no ve secretos, pagos ni mensajes entrantes", async () => {
    await db.exec(`insert into public.messages (wedding_id, direction, status, body) values ('${WEDDING_A}', 'entrante', 'recibido', 'hola')`);
    const r = await as(db, "authenticated", u.clientA1, async (tx) => ({
      secrets: (await tx.query(`select * from public.wedding_secrets`)).rows.length,
      payments: (await tx.query(`select * from public.wedding_payments`)).rows.length,
      inbound: (await tx.query(`select * from public.messages where direction = 'entrante'`)).rows.length,
      outbound: (await tx.query(`select * from public.messages where direction = 'saliente'`)).rows.length,
    }));
    expect(r).toEqual({ secrets: 0, payments: 0, inbound: 0, outbound: 40 });
  });

  it("no puede cambiarse el rol", async () => {
    await expect(
      as(db, "authenticated", u.clientA1, (tx) =>
        tx.query(`update public.profiles set role = 'super_admin' where id = $1`, [u.clientA1]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("sí puede editar su nombre", async () => {
    const affected = await as(db, "authenticated", u.clientA1, async (tx) =>
      (await tx.query(`update public.profiles set full_name = 'Valentina R.' where id = $1`, [u.clientA1])).affectedRows,
    );
    expect(affected).toBe(1);
  });

  it("puede crear una solicitud de cambio en su boda, no en otra", async () => {
    await as(db, "authenticated", u.clientA1, (tx) =>
      tx.query(
        `insert into public.change_requests (wedding_id, type, title, requested_by) values ($1, 'diseno', 'Otra foto en la portada', $2)`,
        [WEDDING_A, u.clientA1],
      ),
    );
    await expect(
      as(db, "authenticated", u.clientA1, (tx) =>
        tx.query(
          `insert into public.change_requests (wedding_id, type, title, requested_by) values ($1, 'diseno', 'x', $2)`,
          [WEDDING_B, u.clientA1],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("no se admite un tercer usuario de la pareja", async () => {
    const third = await createUser(db, "tercero@test.dev", "client");
    await expect(addMember(db, WEDDING_A, third, "client")).rejects.toThrow(/MAX_CLIENT_USERS/);
  });
});

describe("permisos del staff", () => {
  it("el staff sin asignar no ve bodas reales, pero sí demos", async () => {
    const ids = await as(db, "authenticated", u.staffFree, async (tx) =>
      (await tx.query<{ id: string }>(`select id from public.weddings`)).rows.map((r) => r.id),
    );
    expect(ids).toEqual([WEDDING_DEMO]);
  });

  it("el staff asignado edita contenido pero no el paquete ni el interruptor", async () => {
    const affected = await as(db, "authenticated", u.staffA, async (tx) =>
      (await tx.query(`update public.weddings set content = content where id = $1`, [WEDDING_A])).affectedRows,
    );
    expect(affected).toBe(1);
    await expect(
      as(db, "authenticated", u.staffA, (tx) =>
        tx.query(`update public.weddings set plan_id = (select id from public.plans where code = 'concierge') where id = $1`, [WEDDING_A]),
      ),
    ).rejects.toThrow(/FORBIDDEN_COLUMNS/);
    await expect(
      as(db, "authenticated", u.staffA, (tx) =>
        tx.query(`update public.weddings set client_can_edit_guests = true where id = $1`, [WEDDING_A]),
      ),
    ).rejects.toThrow(/FORBIDDEN_COLUMNS/);
  });

  it("el staff no ve facturación", async () => {
    const n = await as(db, "authenticated", u.staffA, async (tx) =>
      (await tx.query(`select * from public.wedding_payments`)).rows.length,
    );
    expect(n).toBe(0);
  });

  it("el staff no puede editar precios", async () => {
    const affected = await as(db, "authenticated", u.staffA, async (tx) =>
      (await tx.query(`update public.plans set price_usd = 1`)).affectedRows,
    );
    expect(affected).toBe(0);
  });

  it("el super admin ve todo y cambia el paquete; las features se recalculan", async () => {
    const r = await as(db, "authenticated", u.admin, async (tx) => {
      const n = (await tx.query(`select id from public.weddings`)).rows.length;
      await tx.query(`update public.weddings set plan_id = (select id from public.plans where code = 'esencial') where id = $1`, [WEDDING_A]);
      await tx.query(`insert into public.wedding_addons (wedding_id, addon_id) select $1, id from public.addons where code = 'album_qr'`, [WEDDING_A]);
      const f = (await tx.query<{ features: Record<string, unknown> }>(`select features from public.weddings where id = $1`, [WEDDING_A])).rows[0]!.features;
      return { n, f };
    });
    expect(r.n).toBe(3);
    expect(r.f.named_passes).toBe(false);
    expect(r.f.photo_album).toBe(true);
    expect(r.f.design_rounds).toBe(1);
  });
});

describe("límite de usuarios de la pareja", () => {
  it("re-agregar a un miembro existente no dispara el límite", async () => {
    await expect(
      db.query(
        `insert into public.wedding_members (wedding_id, user_id, member_role) values ($1, $2, 'client') on conflict (wedding_id, user_id) do nothing`,
        [WEDDING_A, u.clientA1],
      ),
    ).resolves.toBeTruthy();
  });
});
