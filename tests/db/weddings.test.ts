/** Operaciones del admin (src/lib/weddings/repo.ts) contra la base real con RLS. */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import type { Tx } from "@/lib/db";
import * as repo from "@/lib/weddings/repo";
import { createWeddingSchema } from "@/lib/weddings/schemas";
import { guessMapping, validateRows } from "@/lib/import/validate";
import { as, createTestDb, createUser } from "./harness";

let db: PGlite;
let staff: string;
let admin: string;
let otherStaff: string;
const wrap = (tx: Transaction): Tx => ({ query: async <T,>(t: string, p?: unknown[]) => (await tx.query<T>(t, p)).rows });

beforeAll(async () => {
  db = await createTestDb();
  staff = await createUser(db, "staff@t.dev", "staff");
  admin = await createUser(db, "admin@t.dev", "super_admin");
  otherStaff = await createUser(db, "otro@t.dev", "staff");
});

const baseInput = createWeddingSchema.parse({
  eventType: "boda",
  partner1: "Lucía",
  partner2: "Iván",
  slug: "lucia-y-ivan",
  countryCode: "CL",
  timezone: "America/Santiago",
  date: "2027-11-20",
  time: "18:30",
  venues: [
    { kind: "ceremonia", name: "Iglesia Los Dominicos", address: "Av. Apoquindo 9085", time: "18:30" },
    { kind: "recepcion", name: "Casona Santa Rosa", lat: -33.4, lng: -70.6, time: "20:00" },
  ],
  dressCode: "Formal",
  planCode: "esencial",
  addonCodes: ["album_qr"],
  templateCode: "sobre-marfil",
  paletteKey: "marfil",
  rsvpDeadline: "2027-10-31",
  payment: { status: "pagado", provider: "whop", reference: "pay_123", amountUsd: 58 },
});

describe("crear boda", () => {
  it("el staff crea una boda completa; features con add-on, lugares, tiempo en línea", async () => {
    const r = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const created = await repo.createWedding(t, baseInput, "staff");
      const w = await repo.getWedding(t, created.id);
      const venues = await repo.listVenues(t, created.id);
      const payments = await t.query(`select * from public.wedding_payments where wedding_id = $1`, [created.id]);
      return { created, w, venues, payments };
    });
    expect(r.created.slug).toBe("lucia-y-ivan");
    expect(r.w!.features.photo_album).toBe(true); // add-on
    expect(r.w!.features.named_passes).toBe(false); // Esencial
    expect(r.w!.responsible_staff_id).toBe(staff);
    expect(new Date(r.w!.event_at).toISOString()).toBe("2027-11-20T21:30:00.000Z"); // 18:30 en Santiago (UTC-3 en verano)
    expect(new Date(r.w!.online_until!).toISOString().slice(0, 10)).toBe("2028-05-20");
    expect(r.venues.map((v) => v.kind)).toEqual(["ceremonia", "recepcion"]);
    expect(r.venues[1]!.waze_url).toContain("-33.4,-70.6");
    expect(r.venues[0]!.maps_url).toContain("Iglesia");
    expect(r.payments).toHaveLength(0); // el staff no registra pagos
  });

  it("el slug se vuelve único aunque el staff no vea la otra boda", async () => {
    const slugs = await as(db, "authenticated", staff, async (tx) => {
      const a = await repo.createWedding(wrap(tx), baseInput, "staff");
      const b = await repo.createWedding(wrap(tx), baseInput, "staff");
      return [a.slug, b.slug];
    });
    expect(slugs).toEqual(["lucia-y-ivan", "lucia-y-ivan-2"]);
    const viaOther = await as(db, "authenticated", otherStaff, async (tx) =>
      (await tx.query<{ s: string }>(`select public.unique_wedding_slug('valentina-y-andres') s`)).rows[0]!.s,
    );
    expect(viaOther).toBe("valentina-y-andres-2");
  });

  it("el super admin registra el pago", async () => {
    const n = await as(db, "authenticated", admin, async (tx) => {
      const c = await repo.createWedding(wrap(tx), { ...baseInput, slug: "pago" }, "super_admin");
      return (await tx.query(`select 1 from public.wedding_payments where wedding_id = $1 and external_id is null and reference = 'pay_123'`, [c.id])).rows.length;
    });
    expect(n).toBe(1);
  });
});

describe("demo de venta", () => {
  it("se crea con 3 datos, la ve todo el staff y abre como invitación", async () => {
    const demo = await as(db, "authenticated", staff, (tx) =>
      repo.createDemo(wrap(tx), { names: "Sofía y Mateo", date: "2027-09-18", templateCode: "jardin-botanico", countryCode: "EC", leadName: "", leadPhone: "" }),
      { commit: true },
    );
    expect(demo.title).toBe("Sofía & Mateo");
    expect(demo.token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    const seen = await as(db, "authenticated", otherStaff, async (tx) =>
      (await tx.query(`select id from public.weddings where id = $1`, [demo.id])).rows.length,
    );
    expect(seen).toBe(1);
    const inv = await as(db, "anon", null, async (tx) =>
      (await tx.query<{ r: { closed: boolean; wedding: { is_demo: boolean; template_code: string } } }>(`select public.get_invitation($1) r`, [demo.token])).rows[0]!.r,
    );
    expect(inv.closed).toBe(false);
    expect(inv.wedding.is_demo).toBe(true);
    expect(inv.wedding.template_code).toBe("jardin-botanico");
  });

  it("se convierte en boda real sin recapturar: misma fila, sin grupos de ejemplo, con paquete", async () => {
    const r = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const demo = await repo.createDemo(t, { names: "Ana & Luis", date: "2027-05-01", templateCode: "sobre-marfil", countryCode: "CO", leadName: "", leadPhone: "" });
      const w = await repo.getWedding(t, demo.id);
      const conv = await repo.createWedding(
        t,
        createWeddingSchema.parse({
          ...baseInput,
          partner1: w!.partner_1_name,
          partner2: w!.partner_2_name,
          slug: "ana-y-luis",
          countryCode: "CO",
          timezone: "America/Bogota",
          date: "2027-05-01",
          rsvpDeadline: "2027-04-15",
          planCode: "concierge",
          addonCodes: [],
          fromDemoId: demo.id,
        }),
        "staff",
      );
      const after = await repo.getWedding(t, demo.id);
      const groups = await repo.listGroups(t, demo.id);
      return { conv, demoId: demo.id, after, groups };
    });
    expect(r.conv.id).toBe(r.demoId);
    expect(r.after!.is_demo).toBe(false);
    expect(r.after!.status).toBe("pagada");
    expect(r.after!.plan_code).toBe("concierge");
    expect(r.after!.features.wa_inbox).toBe(true);
    expect(r.groups).toHaveLength(0);
  });
});

describe("invitados", () => {
  it("importa 150 grupos desde una hoja validada, con personas y mesas", async () => {
    const headers = ["Grupo", "Celular", "Cupos", "Personas", "Etiquetas", "Mesa"];
    const rows = Array.from({ length: 150 }, (_, i) => [
      `Familia ${i}`,
      i % 3 === 0 ? `+57 300 555 ${String(1000 + i)}` : `9 ${String(61230000 + i * 101)}`,
      String(2 + (i % 3)),
      i % 5 === 0 ? "Titular; Acompañante" : "",
      i % 2 ? "novia" : "novio",
      `Mesa ${1 + (i % 15)}`,
    ]);
    const v = validateRows(rows, guessMapping(headers), { defaultCountry: "CL" });
    expect(v.valid).toBe(150);
    const t0 = performance.now();
    const r = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const { id } = await repo.createWedding(t, { ...baseInput, slug: "import-150" }, "staff");
      await repo.importGroups(t, id, v.rows.map((x) => x.data!));
      const groups = await repo.listGroups(t, id);
      const tables = await t.query(`select * from public.seating_tables where wedding_id = $1`, [id]);
      return { groups, tables: tables.length };
    });
    expect(performance.now() - t0).toBeLessThan(15000);
    expect(r.groups).toHaveLength(150);
    expect(r.tables).toBe(15);
    expect(r.groups[0]!.people).toEqual(["Titular", "Acompañante"]);
    expect(r.groups[0]!.status).toBe("pendiente");
  });

  it("alta manual, teléfono duplicado y edición de personas", async () => {
    const r = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const { id } = await repo.createWedding(t, { ...baseInput, slug: "manual" }, "staff");
      const g = await repo.saveGroup(t, id, { displayName: "Familia Soto", phone: "9 6123 4567", email: "", seats: 3, people: ["Ana Soto"], tags: ["novia"], internalNotes: "" }, "CL");
      let dup = "";
      try {
        await repo.saveGroup(t, id, { displayName: "Otro", phone: "+56961234567", email: "", seats: 1, people: [], tags: [], internalNotes: "" }, "CL");
      } catch (e) {
        dup = (e as Error).message;
      }
      await repo.saveGroup(t, id, { id: g, displayName: "Familia Soto", phone: "9 6123 4567", email: "", seats: 3, people: ["Ana Soto", "Pedro Soto"], tags: ["novia"], internalNotes: "" }, "CL");
      const groups = await repo.listGroups(t, id);
      await repo.addTagToGroups(t, id, [g], "VIP");
      const tagged = await repo.listGroups(t, id);
      const removed = await repo.deleteGroups(t, id, [g]);
      return { dup, people: groups[0]!.people, phone: groups[0]!.phone_e164, tags: tagged[0]!.tags, removed };
    });
    expect(r.dup).toBe("PHONE_DUPLICATE");
    expect(r.phone).toBe("+56961234567");
    expect(r.people).toEqual(["Ana Soto", "Pedro Soto"]);
    expect(r.tags.sort()).toEqual(["novia", "vip"]);
    expect(r.removed).toBe(1);
  });

  it("guardar contenido actualiza el idioma, el diseño y los lugares", async () => {
    const r = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const { id } = await repo.createWedding(t, { ...baseInput, slug: "contenido" }, "staff");
      await repo.saveContent(t, id, {
        language: "es",
        content: { hero: { kicker: "¡Nos casamos!", subtitle: "En la playa" }, faq: [{ q: "¿Niños?", a: "Sí" }] },
        venues: [{ kind: "ceremonia", name: "Playa Blanca", address: "", mapsUrl: "", time: "17:00", notes: "" }],
        templateCode: "jardin-botanico",
        paletteKey: "rosa",
        dateTime: { date: "2027-12-04", time: "17:00" },
        rsvpDeadline: "2027-11-20",
        coupleContactPhone: "9 6123 4500",
      });
      return { w: await repo.getWedding(t, id), venues: await repo.listVenues(t, id) };
    });
    expect((r.w!.content.es as { hero: { subtitle: string } }).hero.subtitle).toBe("En la playa");
    expect(r.w!.template_code).toBe("jardin-botanico");
    expect(r.w!.palette_key).toBe("rosa");
    expect(r.w!.couple_contact_phone).toBe("+56961234500");
    expect(r.venues).toHaveLength(1);
  });
});

describe("orden y vista previa", () => {
  it("la importación conserva el orden del archivo", async () => {
    const names = await as(db, "authenticated", staff, async (tx) => {
      const t = wrap(tx);
      const { id } = await repo.createWedding(t, { ...baseInput, slug: "orden" }, "staff");
      const v = validateRows(
        ["Zeta", "Alfa", "Mu", "Beta"].map((n) => [n, "", "1", "", "", ""]),
        guessMapping(["Grupo", "Celular", "Cupos", "Personas", "Etiquetas", "Mesa"]),
        { defaultCountry: "CL" },
      );
      await repo.importGroups(t, id, v.rows.map((x) => x.data!));
      return (await repo.listGroups(t, id)).map((g) => g.display_name);
    });
    expect(names).toEqual(["Zeta", "Alfa", "Mu", "Beta"]);
  });

  it("preview_invitation: el staff de la boda la ve; otro staff no", async () => {
    const id = await as(db, "authenticated", staff, async (tx) => (await repo.createWedding(wrap(tx), { ...baseInput, slug: "preview" }, "staff")).id, { commit: true });
    const ok = await as(db, "authenticated", staff, async (tx) =>
      (await tx.query<{ r: { group: { display_name: string } } }>(`select public.preview_invitation($1) r`, [id])).rows[0]!.r,
    );
    expect(ok.group.display_name).toBe("Familia Ejemplo");
    await expect(as(db, "authenticated", otherStaff, (tx) => tx.query(`select public.preview_invitation($1)`, [id]))).rejects.toThrow(/FORBIDDEN/);
  });
});
