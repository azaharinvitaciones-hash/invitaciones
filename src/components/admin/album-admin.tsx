"use client";

import { PhotoGrid, type GridPhoto } from "@/components/shared/photo-grid";
import { deleteAlbumPhotoAction } from "@/app/admin/actions";

export function AdminAlbum({ weddingId, photos }: { weddingId: string; photos: GridPhoto[] }) {
  return (
    <PhotoGrid
      photos={photos}
      actionLabel={() => "Eliminar"}
      onAction={async (p) => {
        if (!confirm("¿Eliminar esta foto del álbum?")) return { ok: true };
        const r = await deleteAlbumPhotoAction(weddingId, p.id);
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      }}
    />
  );
}
