"use client";

import { useRef, useState } from "react";
import { compressImage } from "@/lib/media/compress";
import { commitAlbumPhotoAction, prepareAlbumUploadAction } from "./actions";

/** Subida de fotos para invitados: sin cuenta, desde el celular, comprimidas antes de subir. */
export function AlbumUploader({ code }: { code: string }) {
  // Nombre recordado en este celular (input no controlado: se rellena al montarse).
  const nameRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const upload = async (files: File[]) => {
    setBusy(true);
    setError(null);
    setDone(0);
    setTotal(files.length);
    const name = nameRef.current?.value.trim().slice(0, 60) ?? "";
    try {
      localStorage.setItem("album-name", name);
    } catch {
      /* sin almacenamiento */
    }
    for (const file of files) {
      try {
        const blob = await compressImage(file, 2400, 0.85);
        const type = blob.type || file.type;
        const prep = await prepareAlbumUploadAction(code, type);
        if (!prep.ok) throw new Error(prep.error);
        if (prep.target.type === "local") {
          const res = await fetch(prep.target.url, { method: "PUT", body: blob, headers: { "Content-Type": type } });
          if (!res.ok) throw new Error("No pudimos subir la foto.");
        } else {
          const { getBrowserClient } = await import("@/lib/supabase/browser");
          const { error: e } = await getBrowserClient().storage.from("guest-album").uploadToSignedUrl(prep.target.path, prep.target.token, blob, { contentType: type });
          if (e) throw new Error("No pudimos subir la foto.");
        }
        const c = await commitAlbumPhotoAction(code, prep.target.path, name);
        if (!c.ok) throw new Error(c.error);
        setDone((n) => n + 1);
      } catch (err) {
        setError((err as Error).message);
        break;
      }
    }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <label className="block space-y-1">
        <span className="text-sm">Tu nombre (opcional)</span>
        <input
          maxLength={60}
          ref={(el) => {
            nameRef.current = el;
            if (el && !el.value) {
              try {
                el.value = localStorage.getItem("album-name") ?? "";
              } catch {
                /* sin almacenamiento */
              }
            }
          }}
          className="h-12 w-full rounded-xl border border-inv-ink/20 bg-white/80 px-4"
        />
      </label>
      <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-inv-accent bg-inv-paper/70 p-6 text-center">
        <span className="font-inv-heading text-2xl">{busy ? `Subiendo ${done} de ${total}…` : "Elegir fotos"}</span>
        <span className="text-sm text-inv-muted">Puedes elegir varias a la vez</span>
        <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => void upload(Array.from(e.target.files ?? []))} />
      </label>
      <p aria-live="polite" className="text-center">
        {!busy && done > 0 && !error && (done === 1 ? "¡Gracias! Tu foto ya está en el álbum." : `¡Gracias! Tus ${done} fotos ya están en el álbum.`)}
        {error && <span className="text-[#9b2c2c]">{error}</span>}
      </p>
    </div>
  );
}
