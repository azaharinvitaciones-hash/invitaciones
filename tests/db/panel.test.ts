/** Panel de la pareja (fase 4) contra la base real con RLS. */
import { beforeAll, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import type { Tx } from "@/lib/db";
import * as panel from "@/lib/panel/repo";
import * as repo from "@/lib/weddings/repo";
import { buildFinalList } from "@/lib/export/final-list";
import { finalListXlsx } from "@/lib/export/final-list-xlsx";
import { finalListPdf } from "@/lib/export/final-list-pdf";
import { addMember, as, createTestDb, createUser, WEDDING_A, WEDDING_B } from "./harness";

let db: PGlite;
const u = {} as Record<"staff" | "clientA" | "clientB", string>;
const wrap = (tx: Transaction): Tx => ({ query: async <T,>(t: string, p?: unknown[]) => (await tx.query<T>(t, p)).rows });

beforeAll(async () => {
  db = await createTestDb();
  u.staff = await createUser(db, "staff@p.dev", "staff");
  u.clientA = await createUser(db, "a@p.dev", "client");
  u.clientB = await createUser(db, "b@p.dev", "client");
  await addMember(db, WEDDING_A, u.staff, "staff");
  await addMember(db, WEDDING_A, u.clientA, "client");
  await addMember(db, WEDDING_B, u.clientB, "client");
});

describe("lista final", () => {
  it("cuadra con los totales del panel y genera Excel y PDF", async () => {
    const { list, stats } = await as(db, "authenticated", u.clientA, async (tx) => ({
      list: await buildFinalList(wrap(tx), WEDDING_A),
      stats: await panel.getPanelStats(wrap(tx), WEDDING_A),
    }));
    expect(list).not.toBeNull();
    expect(list!.totals.people).toBe(stats.people_confirmed);
    expect(list!.totals.groups).toBe(stats.confirmed_groups);
    expect(list!.totals.pendingGroups).toBe(stats.pending_groups);
    expect(list!.wedding.level).toBe("completa"); // Control Total
    expect(list!.menus.reduce((s, m) => s + m.count, 0)).toBe(list!.totals.people);
    expect(list!.allergies.length).toBe(list!.totals.withAllergies);

    const xlsx = await finalListXlsx(list!);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsx as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Resumen", "Asistentes", "Invitaciones", "Mesas", "Alergias"]);
    expect(wb.getWorksheet("Asistentes")!.rowCount - 1).toBe(stats.people_confirmed);

    const pdf = await finalListPdf(list!);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("nivel básico (Esencial): sin menús ni alergias", async () => {
    const list = await as(db, "authenticated", u.clientA, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set plan_id = (select id from public.plans where code = 'esencial') where id = $1`, [WEDDING_A]);
      await tx.exec("set local role authenticated");
      return buildFinalList(wrap(tx), WEDDING_A);
    });
    expect(list!.wedding.level).toBe("basica");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await finalListXlsx(list!)) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Resumen", "Asistentes", "Invitaciones"]);
    expect(wb.getWorksheet("Asistentes")!.getRow(1).values).toEqual([undefined, "Invitación", "Nombre"]);
  });

  it("la pareja de otra boda no puede generar la lista", async () => {
    const list = await as(db, "authenticated", u.clientB, (tx) => buildFinalList(wrap(tx), WEDDING_A));
    expect(list).toBeNull();
  });
});

describe("solicitudes de cambio", () => {
  it("la pareja crea, no resuelve; el staff resuelve y cuenta la ronda", async () => {
    const id = await as(db, "authenticated", u.clientA, (tx) =>
      panel.createChangeRequest(wrap(tx), WEDDING_A, { type: "diseno", title: "Cambiar la foto de portada", body: "Usar la de la playa" }),
      { commit: true },
    );
    await expect(
      as(db, "authenticated", u.clientA, (tx) => panel.updateChangeRequest(wrap(tx), id, { status: "resuelta", countsAsDesignRound: true })),
    ).rejects.toThrow(/FORBIDDEN/);
    const rounds = await as(db, "authenticated", u.staff, async (tx) => {
      await panel.updateChangeRequest(wrap(tx), id, { status: "resuelta", countsAsDesignRound: true, resolutionNote: "Listo", assignToMe: true });
      return panel.designRounds(wrap(tx), WEDDING_A);
    });
    expect(rounds).toEqual({ used: 1, included: 2 });
    const seenByB = await as(db, "authenticated", u.clientB, (tx) => panel.listChangeRequests(wrap(tx)));
    expect(seenByB.find((r) => r.id === id)).toBeUndefined();
  });
});

describe("muro y aprobación", () => {
  it("la pareja oculta un mensaje de su boda, no de otra", async () => {
    const wall = await as(db, "authenticated", u.clientA, (tx) => panel.listWall(wrap(tx), WEDDING_A));
    expect(wall.length).toBeGreaterThan(0);
    const g = wall[0]!.group_id;
    const after = await as(db, "authenticated", u.clientA, async (tx) => {
      await tx.query(`select public.set_message_hidden($1, true)`, [g]);
      return (await panel.listWall(wrap(tx), WEDDING_A)).find((m) => m.group_id === g)!.hidden;
    });
    expect(after).toBe(true);
    await expect(as(db, "authenticated", u.clientB, (tx) => tx.query(`select public.set_message_hidden($1, true)`, [g]))).rejects.toThrow(/FORBIDDEN/);
  });

  it("aprobar el diseño solo en revisión", async () => {
    await expect(as(db, "authenticated", u.clientA, (tx) => tx.query(`select public.approve_design($1)`, [WEDDING_A]))).rejects.toThrow(/NOT_IN_REVIEW/);
    const status = await as(db, "authenticated", u.clientA, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set status = 'en_revision' where id = $1`, [WEDDING_A]);
      await tx.exec("set local role authenticated");
      await tx.query(`select public.approve_design($1, 'Nos encanta')`, [WEDDING_A]);
      return (await tx.query<{ status: string }>(`select status from public.weddings where id = $1`, [WEDDING_A])).rows[0]!.status;
    });
    expect(status).toBe("aprobada");
    await expect(as(db, "authenticated", u.staff, (tx) => tx.query(`select public.approve_design($1)`, [WEDDING_A]))).rejects.toThrow(/FORBIDDEN/);
  });

  it("la pareja ve la vista previa de su invitación", async () => {
    const r = await as(db, "authenticated", u.clientA, async (tx) => (await tx.query<{ r: { closed: boolean } }>(`select public.preview_invitation($1) r`, [WEDDING_A])).rows[0]!.r);
    expect(r.closed).toBe(false);
    await expect(as(db, "authenticated", u.clientB, (tx) => tx.query(`select public.preview_invitation($1)`, [WEDDING_A]))).rejects.toThrow(/FORBIDDEN/);
  });
});

describe("edición de invitados por la pareja", () => {
  it("con el interruptor, agrega y edita (sin tocar personas); sin él, no", async () => {
    const input = { displayName: "Amigos del colegio", phone: "", email: "", seats: 2, people: [], tags: ["novia"], internalNotes: "" };
    await expect(as(db, "authenticated", u.clientA, (tx) => repo.saveGroup(wrap(tx), WEDDING_A, input, "CO", { keepPeople: true }))).rejects.toThrow();
    const n = await as(db, "authenticated", u.clientA, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set client_can_edit_guests = true where id = $1`, [WEDDING_A]);
      await tx.exec("set local role authenticated");
      const id = await repo.saveGroup(wrap(tx), WEDDING_A, input, "CO", { keepPeople: true });
      await repo.saveGroup(wrap(tx), WEDDING_A, { ...input, id, seats: 3 }, "CO", { keepPeople: true });
      return (await tx.query<{ seats_allocated: number }>(`select seats_allocated from public.guest_groups where id = $1`, [id])).rows[0]!.seats_allocated;
    });
    expect(n).toBe(3);
  });
});
