"use server";

import { asSystem, dbErrorCode } from "@/lib/db";
import { ipHash } from "@/lib/checkin/session";
import { prepareAlbumUpload, type UploadTarget } from "@/lib/media/storage";

type Album = { wedding_id: string; open: boolean };

async function album(code: string): Promise<Album | null> {
  const [r] = await asSystem((tx) => tx.query<{ r: Album | null }>(`select public.album_wedding($1) as r`, [code.slice(0, 20)]));
  return r?.r ?? null;
}

export async function prepareAlbumUploadAction(code: string, contentType: string): Promise<{ ok: true; target: UploadTarget } | { ok: false; error: string }> {
  const a = await album(code);
  if (!a?.open) return { ok: false, error: "El álbum no está disponible." };
  try {
    return { ok: true, target: await prepareAlbumUpload(a.wedding_id, contentType) };
  } catch {
    return { ok: false, error: "Ese tipo de archivo no se puede subir." };
  }
}

export async function commitAlbumPhotoAction(code: string, path: string, uploader: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const ip = await ipHash();
    await asSystem((tx) => tx.query(`select public.album_add_photo($1, $2, $3, $4)`, [code.slice(0, 20), path, uploader, ip]));
    return { ok: true };
  } catch (err) {
    const c = dbErrorCode(err);
    return { ok: false, error: c === "RATE_LIMITED" ? "Subiste muchas fotos seguidas. Espera un momento." : "No pudimos guardar la foto." };
  }
}
