/** Lo que devuelve get_invitation debe cumplir el esquema que usa la página (src/invitation/types.ts). */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { invitationSchema, pickContent, localizedContentSchema } from "@/invitation/types";
import { as, createTestDb } from "./harness";

let db: PGlite;
beforeAll(async () => {
  db = await createTestDb();
});

describe("contrato get_invitation ↔ página", () => {
  it("todas las invitaciones del seed cumplen el esquema y su contenido es válido", async () => {
    const tokens = (await db.query<{ token: string }>(`select token from public.guest_groups`)).rows.map((r) => r.token);
    expect(tokens.length).toBe(51);
    for (const token of tokens) {
      const raw = await as(db, "anon", null, async (tx) =>
        (await tx.query<{ r: unknown }>(`select public.get_invitation($1) r`, [token])).rows[0]!.r,
      );
      const parsed = invitationSchema.safeParse(raw);
      if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues.slice(0, 3)));
      if (!parsed.data.closed) {
        const content = parsed.data.wedding.content[parsed.data.wedding.default_language];
        expect(localizedContentSchema.safeParse(content).success).toBe(true);
        expect(pickContent(parsed.data)).toBeTypeOf("object");
      }
    }
  });

  it("una invitación cerrada también cumple el esquema", async () => {
    const raw = await as(db, "anon", null, async (tx) => {
      await tx.exec("reset role");
      await tx.query(`update public.weddings set status = 'archivada' where slug = 'valentina-y-andres'`);
      const token = (await tx.query<{ token: string }>(`select g.token from public.guest_groups g join public.weddings w on w.id = g.wedding_id where w.slug = 'valentina-y-andres' limit 1`)).rows[0]!.token;
      await tx.exec("set local role anon");
      return (await tx.query<{ r: unknown }>(`select public.get_invitation($1) r`, [token])).rows[0]!.r;
    });
    const parsed = invitationSchema.parse(raw);
    expect(parsed.closed).toBe(true);
  });
});
