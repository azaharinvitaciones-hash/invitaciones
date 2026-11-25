import { getSessionUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { buildFinalList } from "@/lib/export/final-list";
import { slugify } from "@/lib/slug";

/**
 * Descarga de la lista final (pareja y staff). La RLS decide: si el usuario no puede ver la boda, 404.
 *   /api/bodas/<id>/lista-final/xlsx   ·   /api/bodas/<id>/lista-final/pdf
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/bodas/[id]/lista-final/[formato]">) {
  const { id, formato } = await ctx.params;
  if (formato !== "xlsx" && formato !== "pdf") return new Response(null, { status: 404 });
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const list = await withUser(user.id, (tx) => buildFinalList(tx, id)).catch(() => null);
  if (!list) return new Response(null, { status: 404 });

  const name = `lista-final-${slugify(list.wedding.title)}`;
  if (formato === "xlsx") {
    const { finalListXlsx } = await import("@/lib/export/final-list-xlsx");
    const body = await finalListXlsx(list);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  const { finalListPdf } = await import("@/lib/export/final-list-pdf");
  const body = await finalListPdf(list);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
