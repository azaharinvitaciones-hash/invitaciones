import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseEnv } from "@/lib/env";

/**
 * Las tres puertas del invitado (funciones SQL SECURITY DEFINER). El invitado no tiene sesión:
 * se llaman con la clave publicable (rol `anon`). En desarrollo sin Supabase, van a PGlite.
 */
export type GuestRpc =
  | { fn: "get_invitation"; args: { p_token: string } }
  | { fn: "submit_rsvp"; args: { p_token: string; p_payload: unknown; p_ip_hash: string | null } }
  | { fn: "record_invitation_view"; args: { p_token: string; p_device: string | null } };

export class RpcError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "RpcError";
  }
}

const KNOWN_CODES = /\b(INVALID_TOKEN|RATE_LIMITED|RSVP_CLOSED|INVALID_PAYLOAD|SEATS_EXCEEDED)\b/;

function toRpcError(message: string): RpcError {
  return new RpcError(message.match(KNOWN_CODES)?.[1] ?? "UNKNOWN");
}

let anonClient: ReturnType<typeof createClient> | undefined;

async function callSupabase(call: GuestRpc): Promise<unknown> {
  const env = supabaseEnv();
  anonClient ??= createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anonClient.rpc(call.fn, call.args as never);
  if (error) throw toRpcError(error.message);
  return data;
}

async function callLocal(call: GuestRpc): Promise<unknown> {
  const { queryAsAnon } = await import("./local-db");
  try {
    switch (call.fn) {
      case "get_invitation":
        return await queryAsAnon(`select public.get_invitation($1) as r`, [call.args.p_token]);
      case "submit_rsvp":
        return await queryAsAnon(`select public.submit_rsvp($1, $2::jsonb, $3) as r`, [
          call.args.p_token,
          JSON.stringify(call.args.p_payload),
          call.args.p_ip_hash,
        ]);
      case "record_invitation_view":
        return await queryAsAnon(`select public.record_invitation_view($1, $2) as r`, [
          call.args.p_token,
          call.args.p_device,
        ]);
    }
  } catch (err) {
    if (err instanceof RpcError) throw err;
    throw toRpcError((err as Error).message ?? "");
  }
}

/** Base local: en `next dev` sin Supabase, o en `next start` con ALLOW_LOCAL_DB=1 (solo para medir con Lighthouse). */
export const usingLocalDb =
  !isSupabaseConfigured && (process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_DB === "1");

/**
 * Selector de perfiles en /login (sin enlace mágico). Siempre con la base local; con Supabase solo si DEV_LOGIN=1.
 * SOLO PARA PRUEBAS: cualquiera que abra /login puede entrar como cualquier usuario.
 */
export const devLoginEnabled = usingLocalDb || process.env.DEV_LOGIN === "1";

export async function guestRpc(call: GuestRpc): Promise<unknown> {
  if (isSupabaseConfigured) return callSupabase(call);
  if (usingLocalDb) return callLocal(call);
  throw new Error("Supabase no está configurado.");
}
