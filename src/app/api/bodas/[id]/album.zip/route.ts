import JSZip from "jszip";
import { getSessionUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { readAlbumPhoto } from "@/lib/media/storage";
import { slugify } from "@/lib/slug";

/** Descarga del álbum de invitados en .zip (pareja o staff de la boda; RLS decide). */
export async function GET(_req: Request, ctx: RouteContext<"/api/bodas/[id]/album.zip">) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const data = await withUser(user.id, async (tx) => ({
    w: (await tx.query<{ title: string }>(`select coalesce(display_title, partner_1_name) as title from public.weddings where id = $1`, [id]))[0],
    photos: await tx.query<{ storage_path: string; uploader_name: string | null; created_at: Date }>(
      `select storage_path, uploader_name, created_at from public.photos where wedding_id = $1 and kind = 'album_invitados' and not is_hidden order by created_at`,
      [id],
    ),
  })).catch(() => null);
  if (!data?.w) return new Response(null, { status: 404 });
  const zip = new JSZip();
  let i = 0;
  for (const p of data.photos) {
    const bytes = await readAlbumPhoto(p.storage_path);
    if (!bytes) continue;
    i++;
    const ext = p.storage_path.split(".").pop();
    const who = p.uploader_name ? `-${slugify(p.uploader_name)}` : "";
    zip.file(`${String(i).padStart(4, "0")}${who}.${ext}`, bytes);
  }
  const body = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
  return new Response(body as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="album-${slugify(data.w.title)}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
