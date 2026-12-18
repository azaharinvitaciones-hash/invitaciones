/** El archivo que se pega en Supabase debe ejecutarse completo y sin errores. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

describe("setup_completo.sql", () => {
  it("se ejecuta de punta a punta sobre una base vacía", async () => {
    const db = new PGlite({ extensions: { pgcrypto } });
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "local", "supabase-stub.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "setup_completo.sql"), "utf8"));
    const r = await db.query<{ n: number }>(`select count(*)::int n from public.guest_groups where wedding_id = '11111111-1111-4111-8111-111111111111'`);
    expect(r.rows[0]!.n).toBe(40);
  });

  it("el seed se puede volver a ejecutar", async () => {
    const db = new PGlite({ extensions: { pgcrypto } });
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "local", "supabase-stub.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "setup_completo.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "seed.sql"), "utf8"));
    const r = await db.query<{ n: number }>(`select count(*)::int n from public.weddings`);
    expect(r.rows[0]!.n).toBe(3);
  });
});

describe("setup_produccion.sql", () => {
  it("instala esquema y catálogo, sin bodas de prueba", async () => {
    const db = new PGlite({ extensions: { pgcrypto } });
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "local", "supabase-stub.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "setup_produccion.sql"), "utf8"));
    const n = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0]!.n;
    expect(await n(`select count(*)::int n from public.weddings`)).toBe(0);
    expect(await n(`select count(*)::int n from public.organizations`)).toBe(1);
    expect(await n(`select count(*)::int n from public.plans`)).toBe(3);
    expect(await n(`select count(*)::int n from public.templates`)).toBe(8);
    expect(await n(`select count(*)::int n from public.wa_templates`)).toBe(3);
    expect(await n(`select count(*)::int n from public.quick_replies`)).toBe(3);
  });
});
