/** Fase 6: check-in, álbum de invitados y anonimización. */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { addMember, as, createTestDb, createUser, WEDDING_A, WEDDING_B } from "./harness";

let db: PGlite;
let staff: string;
let admin: string;
let client: string;
let code: string;
const q = async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;

beforeAll(async () => {
  db = await createTestDb();
  staff = await createUser(db, "s@x.dev", "staff");
  admin = await createUser(db, "a@x.dev", "super_admin");
  client = await createUser(db, "c@x.dev", "client");
  await addMember(db, WEDDING_A, staff, "staff");
  await addMember(db, WEDDING_A, client, "client");
  code = (await q<{ c: string }>(`select checkin_code c from public.weddings where id = $1`, [WEDDING_A]))[0]!.c;
});

describe("check-in", () => {
  it("solo el staff de la boda fija el PIN; el PIN correcto abre, el incorrecto no", async () => {
    await expect(as(db, "authenticated", client, (tx) => tx.query(`select public.set_checkin_pin($1, '1234')`, [WEDDING_A]))).rejects.toThrow(/FORBIDDEN/);
    await expect(as(db, "authenticated", staff, (tx) => tx.query(`select public.set_checkin_pin($1, '12')`, [WEDDING_A]))).rejects.toThrow(/INVALID_PIN/);
    await as(db, "authenticated", staff, (tx) => tx.query(`select public.set_checkin_pin($1, '482913')`, [WEDDING_A]), { commit: true });
    expect((await q<{ w: string | null }>(`select public.checkin_verify_pin($1, '000000') w`, [code]))[0]!.w).toBeNull();
    expect((await q<{ w: string | null }>(`select public.checkin_verify_pin($1, '482913') w`, [code]))[0]!.w).toBe(WEDDING_A);
    // la pareja no ve el hash del PIN
    const secrets = await as(db, "authenticated", client, async (tx) => (await tx.query(`select * from public.wedding_secrets`)).rows);
    expect(secrets).toHaveLength(0);
  });

  it("limita los intentos de PIN", async () => {
    let error = "";
    try {
      for (let i = 0; i < 12; i++) await q(`select public.checkin_verify_pin($1, '999999', 'ip-x')`, [code]);
    } catch (e) {
      error = (e as Error).message;
    }
    expect(error).toMatch(/RATE_LIMITED/);
  });

  it("lee el QR del pase, registra llegadas por partes y no supera los cupos", async () => {
    const pass = (await q<{ p: string }>(`select pass_code p from public.guest_groups where display_name = 'Familia Ríos Martínez'`))[0]!.p;
    const found = (await q<{ r: { display_name: string; attending: number; arrived: number; group_id: string } }>(`select public.checkin_lookup($1, $2) r`, [WEDDING_A, `INV1:${pass}`]))[0]!.r;
    expect(found).toMatchObject({ display_name: "Familia Ríos Martínez", attending: 4, arrived: 0 });
    // Un pase de otra boda no se encuentra
    expect((await q<{ r: unknown }>(`select public.checkin_lookup($1, $2) r`, [WEDDING_B, `INV1:${pass}`]))[0]!.r).toBeNull();
    await q(`select public.checkin_register($1, $2, 2)`, [WEDDING_A, found.group_id]);
    await q(`select public.checkin_register($1, $2, 2)`, [WEDDING_A, found.group_id]);
    await expect(q(`select public.checkin_register($1, $2, 1)`, [WEDDING_A, found.group_id])).rejects.toThrow(/CHECKIN_EXCEEDS_SEATS/);
    const again = (await q<{ r: { arrived: number } }>(`select public.checkin_lookup($1, $2) r`, [WEDDING_A, pass]))[0]!.r;
    expect(again.arrived).toBe(4);
    const search = await q<{ r: { display_name: string } }>(`select r from public.checkin_search($1, 'Claudia') r`, [WEDDING_A]);
    expect(search.map((s) => s.r.display_name)).toContain("Familia Ríos Martínez");
  });
});

describe("álbum de invitados", () => {
  it("cerrado sin la función; abierto con ella; solo rutas de la propia boda", async () => {
    const albumCode = (await q<{ c: string }>(`select album_code c from public.weddings where id = $1`, [WEDDING_A]))[0]!.c;
    const closed = (await q<{ r: { open: boolean } }>(`select public.album_wedding($1) r`, [albumCode]))[0]!.r;
    expect(closed.open).toBe(false); // Control Total no incluye álbum
    await expect(q(`select public.album_add_photo($1, $2, 'Tía Rosa')`, [albumCode, `${WEDDING_A}/album-x.jpg`])).rejects.toThrow(/ALBUM_CLOSED/);
    await q(`insert into public.wedding_addons (wedding_id, addon_id) select $1, id from public.addons where code = 'album_qr'`, [WEDDING_A]);
    expect((await q<{ r: { open: boolean } }>(`select public.album_wedding($1) r`, [albumCode]))[0]!.r.open).toBe(true);
    await expect(q(`select public.album_add_photo($1, $2, 'x')`, [albumCode, `${WEDDING_B}/album-x.jpg`])).rejects.toThrow(/INVALID_PATH/);
    const id = (await q<{ id: string }>(`select public.album_add_photo($1, $2, 'Tía Rosa') id`, [albumCode, `${WEDDING_A}/album-1.jpg`]))[0]!.id;
    expect(id).toBeTruthy();
    // la pareja puede ocultarla
    const n = await as(db, "authenticated", client, async (tx) => (await tx.query(`update public.photos set is_hidden = true where id = $1`, [id])).affectedRows);
    expect(n).toBe(1);
  });
});

describe("anonimización", () => {
  it("solo el super admin; borra datos personales y conserva los conteos", async () => {
    await expect(as(db, "authenticated", staff, (tx) => tx.query(`select public.anonymize_wedding_guests($1)`, [WEDDING_A]))).rejects.toThrow(/FORBIDDEN/);
    const before = (await q<{ p: number }>(`select sum(attending_count)::int p from public.rsvps where wedding_id = $1`, [WEDDING_A]))[0]!.p;
    const n = await as(db, "authenticated", admin, async (tx) => (await tx.query<{ n: number }>(`select public.anonymize_wedding_guests($1) n`, [WEDDING_A])).rows[0]!.n, { commit: true });
    expect(n).toBeGreaterThanOrEqual(40);
    const left = (await q<{ phones: number; names: number; msgs: number }>(
      `select (select count(*) from public.guest_groups where wedding_id = $1 and phone_e164 is not null)::int phones,
              (select count(*) from public.guests where wedding_id = $1 and full_name is not null)::int names,
              (select count(*) from public.rsvps where wedding_id = $1 and message_to_couple is not null)::int msgs`,
      [WEDDING_A],
    ))[0]!;
    expect(left).toEqual({ phones: 0, names: 0, msgs: 0 });
    const after = (await q<{ p: number }>(`select sum(attending_count)::int p from public.rsvps where wedding_id = $1`, [WEDDING_A]))[0]!.p;
    expect(after).toBe(before);
  });
});
