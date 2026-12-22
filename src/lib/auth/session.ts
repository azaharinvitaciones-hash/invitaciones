import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { devLoginEnabled } from "@/lib/invitation/backend";
import { withUser } from "@/lib/db";

export type AppRole = "super_admin" | "staff" | "client";

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: AppRole;
};

/** Cookie del selector de usuarios de prueba (solo con la base local). */
export const DEV_USER_COOKIE = "dev_user";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function currentUserId(): Promise<string | null> {
  // La sesión siempre es de la petición. Declararlo antes de leerla evita que Next prerenderice
  // y falle con el Date.now() que usa Supabase al validar el token.
  await connection();
  // Selector de perfiles de prueba (base local o DEV_LOGIN=1).
  if (devLoginEnabled) {
    const id = (await cookies()).get(DEV_USER_COOKIE)?.value;
    if (id && UUID_RE.test(id)) return id;
  }
  if (isSupabaseConfigured) {
    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    return (data?.claims?.sub as string | undefined) ?? null;
  }
  return null;
}

/**
 * Capa de acceso a datos (DAL): una sola lectura de la sesión por request.
 * El rol se lee del perfil en Postgres (fuente de verdad), con RLS del propio usuario.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const sub = await currentUserId();
  if (!sub) return null;
  const rows = await withUser(sub, (tx) =>
    tx.query<{ id: string; email: string | null; full_name: string | null; role: AppRole; is_active: boolean }>(
      `select id, email, full_name, role, is_active from public.profiles where id = $1`,
      [sub],
    ),
  );
  const profile = rows[0];
  if (!profile || !profile.is_active) return null;
  return { id: profile.id, email: profile.email, fullName: profile.full_name, role: profile.role };
});

export async function requireUser(next = "/inicio"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (user.role === "client") redirect("/panel");
  return user;
}

export async function requireSuperAdmin(): Promise<SessionUser> {
  const user = await requireStaff();
  if (user.role !== "super_admin") redirect("/admin");
  return user;
}

export function homeFor(role: AppRole): "/admin" | "/panel" {
  return role === "client" ? "/panel" : "/admin";
}
