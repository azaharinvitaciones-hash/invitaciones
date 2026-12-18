import "server-only";
import { connection } from "next/server";
import { usingLocalDb } from "@/lib/invitation/backend";

/**
 * Acceso a Postgres desde el servidor, SIEMPRE dentro de una transacción.
 *
 *  - withUser(userId, fn): ejecuta como `authenticated` con los claims del usuario → RLS real.
 *  - asSystem(fn): rol del dueño (salta RLS). Solo para operaciones de sistema ya autorizadas.
 *
 * Local sin Supabase: PGlite (.data/pglite). Producción: DATABASE_URL de Supabase (Supavisor, modo transacción).
 */
export type Row = Record<string, unknown>;
export interface Tx {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

type Runner = <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;

type GlobalWithSql = typeof globalThis & { __pgSql?: import("postgres").Sql };
const g = globalThis as GlobalWithSql;

async function getRunner(opts: { cacheable?: boolean } = {}): Promise<Runner> {
  // Leer la base es dato de request (no se prerenderiza), salvo lecturas públicas cacheadas ("use cache").
  if (!opts.cacheable) {
    try {
      await connection();
    } catch {
      /* fuera de un render (tests, scripts): no aplica */
    }
  }
  if (usingLocalDb) {
    const { localDb } = await import("@/lib/invitation/local-db");
    const db = await localDb();
    return (fn) =>
      db.transaction((tx) =>
        fn({ query: async <T,>(text: string, params?: unknown[]) => (await tx.query<T>(text, params)).rows }),
      );
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL (cadena de conexión de Supabase, modo transacción, puerto 6543).");
  if (!g.__pgSql) {
    const { default: postgres } = await import("postgres");
    // En Vercel cada instancia es efímera y hay muchas a la vez: una conexión por instancia
    // y se suelta pronto, para no agotar el pooler de Supabase (EMAXCONNSESSION).
    const serverless = Boolean(process.env.VERCEL);
    // Los parámetros `$n::jsonb` llegan ya serializados (pgJson / JSON.stringify), igual que en PGlite.
    // Por defecto postgres.js los vuelve a pasar por JSON.stringify y Postgres guarda un string JSON
    // en vez del objeto: así se rompían la vista previa y el guardado del contenido.
    const asJson = (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x));
    g.__pgSql = postgres(url, {
      prepare: false,
      max: serverless ? 1 : 5,
      idle_timeout: serverless ? 5 : 20,
      connect_timeout: 10,
      types: {
        json: { to: 114, from: [114], serialize: asJson, parse: (x: string) => JSON.parse(x) },
        jsonb: { to: 3802, from: [3802], serialize: asJson, parse: (x: string) => JSON.parse(x) },
      },
    });
  }
  const sql = g.__pgSql;
  return (fn) =>
    sql.begin((s) =>
      fn({ query: async <T,>(text: string, params?: unknown[]) => (await s.unsafe(text, (params ?? []) as never[])) as unknown as T[] }),
    ) as Promise<never>;
}

export async function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const run = await getRunner();
  return run(async (tx) => {
    await tx.query(
      `select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`,
      [userId, JSON.stringify({ sub: userId, role: "authenticated" })],
    );
    await tx.query(`set local role authenticated`);
    return fn(tx);
  });
}

export async function asSystem<T>(fn: (tx: Tx) => Promise<T>, opts: { cacheable?: boolean } = {}): Promise<T> {
  const run = await getRunner(opts);
  return run(async (tx) => {
    await tx.query(`select set_config('app.actor_type', 'system', true)`);
    return fn(tx);
  });
}

/** Mensaje de error de Postgres → código conocido (los RAISE de nuestras funciones). */
export function dbErrorCode(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const m = msg.match(/\b([A-Z][A-Z_]{4,})\b/);
  if (m) return m[1]!;
  if (/duplicate key/.test(msg)) return "DUPLICATE";
  if (/row-level security|permission denied/.test(msg)) return "FORBIDDEN";
  return "UNKNOWN";
}

/**
 * Arreglo JS → literal de arreglo de Postgres ('{"a","b"}'), para pasarlo como texto con `$n::text[]`.
 * Así el SQL es idéntico en PGlite y en postgres.js (que sin prepared statements no infiere tipos).
 */
export function pgArray(values: readonly (string | number)[]): string {
  return `{${values.map((v) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}`;
}

/** Objeto → JSON para `$n::jsonb`. */
export const pgJson = (value: unknown) => JSON.stringify(value);
