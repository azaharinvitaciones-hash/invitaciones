import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/safe-next";

const OTP_TYPES: EmailOtpType[] = ["email", "magiclink", "invite", "signup", "recovery", "email_change"];

/**
 * Destino del enlace mágico y del ingreso con Google. Soporta:
 *  - token_hash + type (plantilla de correo recomendada: funciona aunque abras el correo en otro dispositivo)
 *  - code (flujo PKCE: enlace mágico por defecto de Supabase y regreso de Google)
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  // Google (OAuth) vuelve con ?error=…&error_code=… cuando Supabase rechaza el ingreso,
  // p. ej. signup_disabled: ese Gmail no tiene cuenta (solo entran usuarios invitados).
  const oauthError = url.searchParams.get("error") ?? url.searchParams.get("error_code");

  const target = request.nextUrl.clone();
  target.search = "";
  if (ok) {
    target.pathname = next;
  } else {
    target.pathname = "/login";
    target.searchParams.set("error", oauthError ? "google" : "enlace");
  }
  return NextResponse.redirect(target);
}
