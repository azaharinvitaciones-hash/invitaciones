import "server-only";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";

/**
 * Base local para desarrollo SIN Supabase: PGlite (Postgres en WebAssembly) persistido en `.data/pglite`,
 * con exactamente las mismas migraciones, RLS y funciones que producción.
 * Las llamadas del invitado corren con el rol `anon`, igual que vía la API de Supabase.
 *
 * Nunca se usa en producción (ver ./backend.ts). Para empezar de cero: `npm run dev:reset`.
 */

const root = process.cwd();
const dataDir = join(root, ".data", process.env.LOCAL_DB_DIR ?? "pglite");

type GlobalWithDb = typeof globalThis & { __localDb?: Promise<PGlite> };
const g = globalThis as GlobalWithDb;

async function init(): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
  mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir, { extensions: { pgcrypto } });
  await db.waitReady;

  const dir = join(root, "supabase", "migrations");
  const files = readdirSync(dir).filter((x) => x.endsWith(".sql")).sort();
  const ready = await db.query<{ t: string | null }>(`select to_regclass('public.weddings')::text as t`);
  await db.exec(`create schema if not exists _local; create table if not exists _local.migrations (name text primary key, applied_at timestamptz default now())`);

  if (!ready.rows[0]?.t) {
    console.info("[local-db] Creando base local con migraciones y seed…");
    await db.exec(readFileSync(join(root, "supabase", "local", "supabase-stub.sql"), "utf8"));
    for (const f of files) {
      await db.exec(readFileSync(join(dir, f), "utf8"));
      await db.query(`insert into _local.migrations (name) values ($1)`, [f]);
    }
    await db.exec(readFileSync(join(root, "supabase", "seed.sql"), "utf8"));
    console.info("[local-db] Lista. Abre http://localhost:3000/dev para ver los enlaces de invitación.");
  } else {
    // Base creada antes del registro de migraciones (fase 2): las tres primeras ya estaban aplicadas.
    const tracked = await db.query<{ n: number }>(`select count(*)::int as n from _local.migrations`);
    if (!tracked.rows[0]?.n) {
      for (const f of files.filter((x) => x < "20261124000400")) {
        await db.query(`insert into _local.migrations (name) values ($1) on conflict do nothing`, [f]);
      }
    }
    const applied = new Set((await db.query<{ name: string }>(`select name from _local.migrations`)).rows.map((r) => r.name));
    for (const f of files.filter((x) => !applied.has(x))) {
      console.info(`[local-db] Aplicando migración ${f}`);
      await db.exec(readFileSync(join(dir, f), "utf8"));
      await db.query(`insert into _local.migrations (name) values ($1)`, [f]);
    }
  }
  // Usuarios de prueba (idempotente): permite entrar al admin y al panel sin Supabase Auth.
  // Si las bodas del seed no existen (p. ej. se borraron), se omite.
  const seeded = await db.query<{ n: number }>(`select count(*)::int as n from public.weddings where id = '11111111-1111-4111-8111-111111111111'`);
  if (seeded.rows[0]?.n) {
    try {
      await db.exec(readFileSync(join(root, "supabase", "local", "dev-users.sql"), "utf8"));
    } catch (err) {
      console.error("[local-db] No se pudieron cargar los usuarios de prueba:", (err as Error).message);
    }
  }
  return db;
}

export function localDb(): Promise<PGlite> {
  if (!g.__localDb) {
    g.__localDb = init().catch((err) => {
      g.__localDb = undefined;
      throw err;
    });
  }
  return g.__localDb;
}

export function localDbExists(): boolean {
  return existsSync(dataDir);
}

/** Ejecuta una consulta con el rol `anon` (RLS y grants reales), en una transacción. */
export async function queryAsAnon<T>(sql: string, params: unknown[]): Promise<T | undefined> {
  const db = await localDb();
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    const res = await tx.query<{ r: T }>(sql, params);
    return res.rows[0]?.r;
  });
}
