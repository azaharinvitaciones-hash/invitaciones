import "server-only";
import { isSupabaseConfigured, siteUrl } from "@/lib/env";
import { asSystem } from "@/lib/db";

/**
 * Crea (o reutiliza) la cuenta de la pareja y le envía el enlace de acceso.
 *  - Supabase: inviteUserByEmail (plantilla "Invite user" → /auth/confirm). Si ya existe, magic link normal.
 *  - Local: crea el usuario en la base de prueba (entra con el selector de /login).
 * Devuelve el id del usuario. Quien llama ya verificó que es staff de la boda.
 */
export async function ensureClientUser(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const existing = await asSystem((tx) =>
    tx.query<{ id: string; role: string }>(`select id, role from public.profiles where lower(email) = $1`, [normalized]),
  );
  if (existing[0]) {
    if (existing[0].role !== "client") throw new Error("NOT_A_CLIENT");
    if (isSupabaseConfigured) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      await createAdminClient().auth.signInWithOtp({
        email: normalized,
        options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl}/auth/confirm?next=/panel` },
      });
    }
    return existing[0].id;
  }

  if (isSupabaseConfigured) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data, error } = await createAdminClient().auth.admin.inviteUserByEmail(normalized, {
      redirectTo: `${siteUrl}/auth/confirm?next=/panel`,
    });
    if (error || !data.user) throw new Error("INVITE_FAILED");
    return data.user.id;
  }

  const rows = await asSystem((tx) =>
    tx.query<{ id: string }>(
      `insert into auth.users (email, raw_app_meta_data) values ($1, '{"role":"client"}') returning id`,
      [normalized],
    ),
  );
  console.info(`[local] Usuario de la pareja creado: ${normalized} (entra desde /login)`);
  return rows[0]!.id;
}
