import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // La invitación (/i), el check-in y los webhooks no pasan por aquí: no usan sesión.
  matcher: ["/admin/:path*", "/panel/:path*", "/vista-previa/:path*", "/inicio", "/login"],
};
