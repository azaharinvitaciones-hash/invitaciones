"use client";

import { PhotoGrid, type GridPhoto } from "@/components/shared/photo-grid";
import { setPhotoHiddenAction } from "@/app/panel/actions";

export function CoupleAlbum({ photos }: { photos: GridPhoto[] }) {
  return (
    <PhotoGrid
      photos={photos}
      actionLabel={(p) => (p.hidden ? "Mostrar" : "Ocultar")}
      onAction={async (p) => {
        const r = await setPhotoHiddenAction(p.id, !p.hidden);
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      }}
    />
  );
}
