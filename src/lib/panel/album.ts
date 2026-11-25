import "server-only";
import type { Tx } from "@/lib/db";
import { albumUrls } from "@/lib/media/storage";
import type { GridPhoto } from "@/components/shared/photo-grid";

export async function loadAlbum(tx: Tx, weddingId: string): Promise<GridPhoto[]> {
  const rows = await tx.query<{ id: string; storage_path: string; uploader_name: string | null; is_hidden: boolean }>(
    `select id, storage_path, uploader_name, is_hidden from public.photos where wedding_id = $1 and kind = 'album_invitados' order by created_at desc limit 500`,
    [weddingId],
  );
  const urls = await albumUrls(rows.map((r) => r.storage_path));
  return rows.filter((r) => urls[r.storage_path]).map((r) => ({ id: r.id, url: urls[r.storage_path]!, uploader: r.uploader_name, hidden: r.is_hidden }));
}
