import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

/**
 * Cliente con la clave secreta: SALTA RLS. Úsalo solo en el servidor y solo para
 * operaciones de sistema (invitar usuarios, webhooks, cron, subidas validadas del invitado).
 * Nunca para leer datos "en nombre" de un usuario: para eso está createClient() de ./server.
 */
export function createAdminClient() {
  return createClient(supabaseEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
