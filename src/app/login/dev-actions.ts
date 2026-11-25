"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { devLoginEnabled } from "@/lib/invitation/backend";
import { DEV_USER_COOKIE } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/safe-next";

/** SOLO PRUEBAS (base local o DEV_LOGIN=1): entrar como un usuario de prueba. */
export async function devSignIn(formData: FormData) {
  if (!devLoginEnabled) throw new Error("No disponible");
  const id = String(formData.get("user_id") ?? "");
  (await cookies()).set(DEV_USER_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  redirect(safeNext(String(formData.get("next") ?? "")));
}
