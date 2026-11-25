import { PGlite, type Transaction } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..", "..");

export function migrationFiles(): string[] {
  const dir = join(root, "supabase", "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => join(dir, f));
}

/** Base de datos efímera con el esquema completo y el seed cargados. */
export async function createTestDb({ seed = true } = {}): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(readFileSync(join(root, "supabase", "local", "supabase-stub.sql"), "utf8"));
  for (const file of migrationFiles()) {
    try {
      await db.exec(readFileSync(file, "utf8"));
    } catch (err) {
      throw new Error(`Falló la migración ${file}: ${(err as Error).message}`);
    }
  }
  if (seed) {
    await db.exec(readFileSync(join(root, "supabase", "seed.sql"), "utf8"));
  }
  return db;
}

type Role = "anon" | "authenticated";

/**
 * Ejecuta `fn` como un usuario de la API (con RLS), dentro de una transacción
 * que se revierte al final para no ensuciar la base (salvo `{ commit: true }`).
 */
export async function as<T>(
  db: PGlite,
  role: Role,
  userId: string | null,
  fn: (tx: Transaction) => Promise<T>,
  opts: { commit?: boolean } = {},
): Promise<T> {
  let result: T;
  let failure: unknown;
  try {
    await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ""]);
      await tx.exec(`set local role ${role}`);
      try {
        result = await fn(tx);
      } catch (err) {
        failure = err;
      }
      if (!opts.commit || failure !== undefined) await tx.rollback();
    });
  } catch (err) {
    // rollback() hace que transaction() rechace; lo ignoramos.
    if (failure === undefined && !(err instanceof Error && /rollback/i.test(err.message))) failure = err;
  }
  if (failure !== undefined) throw failure;
  return result!;
}

/** Crea un usuario en auth.users (el trigger crea su perfil) y devuelve su id. */
export async function createUser(
  db: PGlite,
  email: string,
  role: "super_admin" | "staff" | "client",
): Promise<string> {
  const res = await db.query<{ id: string }>(
    `insert into auth.users (email, raw_app_meta_data) values ($1, jsonb_build_object('role', $2::text)) returning id`,
    [email, role],
  );
  return res.rows[0]!.id;
}

export async function addMember(
  db: PGlite,
  weddingId: string,
  userId: string,
  memberRole: "client" | "staff",
): Promise<void> {
  await db.query(
    `insert into public.wedding_members (wedding_id, user_id, member_role) values ($1, $2, $3)`,
    [weddingId, userId, memberRole],
  );
}

export const WEDDING_A = "11111111-1111-4111-8111-111111111111";
export const WEDDING_B = "22222222-2222-4222-8222-222222222222";
export const WEDDING_DEMO = "33333333-3333-4333-8333-333333333333";
