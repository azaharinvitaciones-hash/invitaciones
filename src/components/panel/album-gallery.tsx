"use client";

import { PhotoGrid, type GridPhoto } from "@/components/shared/photo-grid";
import { getMessages } from "@/i18n";
import { setPhotoHiddenAction } from "@/app/panel/actions";

export function CoupleAlbum({ photos }: { photos: GridPhoto[] }) {
  const t = getMessages().panel.album;
  return (
    <PhotoGrid
      photos={photos}
      actionLabel={(p) => (p.hidden ? t.show : t.hide)}
      onAction={async (p) => {
        const r = await setPhotoHiddenAction(p.id, !p.hidden);
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      }}
    />
  );
}
