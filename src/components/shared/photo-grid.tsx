"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export type GridPhoto = { id: string; url: string; uploader: string | null; hidden: boolean };

/** Galería del álbum con una acción por foto (ocultar para la pareja, eliminar para el staff). */
export function PhotoGrid({
  photos,
  actionLabel,
  onAction,
}: {
  photos: GridPhoto[];
  actionLabel: (p: GridPhoto) => string;
  onAction: (p: GridPhoto) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [pending, start] = useTransition();
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {photos.map((p) => (
        <li key={p.id} className={cn("group relative aspect-square overflow-hidden rounded-xl bg-muted", p.hidden && "opacity-40")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt={p.uploader ? `Foto de ${p.uploader}` : "Foto del álbum"} loading="lazy" className="size-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent p-2 text-xs text-white">
            <span className="truncate">{p.uploader ?? ""}</span>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await onAction(p);
                  if (!r.ok) toast.error(r.error ?? "Error");
                })
              }
              className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-black"
            >
              {actionLabel(p)}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
