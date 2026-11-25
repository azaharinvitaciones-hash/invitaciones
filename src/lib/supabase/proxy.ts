import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, supabaseEnv } from "@/lib/env";

const PROTECTED_PREFIXES = ["/admin", "/panel", "/vista-previa"];

/**
 * Refresca la sesión en cada request protegido y redirige (chequeo optimista) a /login
 * si no hay sesión. La autorización real ocurre en el servidor (DAL) y en Postgres (RLS).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Sin Supabase (desarrollo local con PGlite): sesión del selector de usuarios de prueba.
  if (!isSupabaseConfigured) {
    if (isProtected && !request.cookies.get("dev_user")) return redirectToLogin(request, pathname + search);
    return response;
  }

  // Selector de perfiles de prueba (DEV_LOGIN=1) sobre Supabase: basta la cookie.
  if (process.env.DEV_LOGIN === "1" && request.cookies.get("dev_user")) return response;

  const env = supabaseEnv();
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
        },
      },
    },
  );

  // No pongas código entre createServerClient y getClaims: puede cerrar sesiones al azar.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);
  if (!isLoggedIn && isProtected) return redirectToLogin(request, pathname + search);
  return response;
}

function redirectToLogin(request: NextRequest, next: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}
