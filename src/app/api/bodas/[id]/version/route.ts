import { getSessionUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";

/** Huella de los datos de la boda: el panel la consulta en modo local (sin Supabase Realtime). */
export async function GET(_req: Request, ctx: RouteContext<"/api/bodas/[id]/version">) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const rows = await withUser(user.id, (tx) =>
    tx.query<{ v: string | null }>(`select public.wedding_data_version($1) as v`, [id]),
  ).catch(() => null);
  return Response.json({ v: rows?.[0]?.v ?? null }, { headers: { "Cache-Control": "no-store" } });
}
