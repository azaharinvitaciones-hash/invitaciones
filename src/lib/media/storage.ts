import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";
import { isSupabaseConfigured } from "@/lib/env";

export type MediaKind = "hero" | "story" | "gallery" | "music";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
};
export const ALLOWED_TYPES = Object.keys(EXT);

export type UploadTarget =
  | { type: "supabase"; path: string; token: string }
  | { type: "local"; path: string; url: string };

/**
 * Prepara una subida directa desde el navegador (sin pasar el archivo por el servidor de Next):
 *  - Supabase: URL firmada de un solo uso en el bucket público `wedding-media`.
 *  - Local: PUT a /api/media-local (se guarda en .data/media).
 * Quien llama ya verificó que el usuario es staff de la boda.
 */
export async function prepareUpload(weddingId: string, kind: MediaKind, contentType: string): Promise<UploadTarget> {
  const ext = EXT[contentType];
  if (!ext) throw new Error("MEDIA_TYPE");
  const path = `${weddingId}/${kind}-${randomUUID().slice(0, 12)}.${ext}`;
  if (isSupabaseConfigured) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data, error } = await createAdminClient().storage.from("wedding-media").createSignedUploadUrl(path);
    if (error || !data) throw new Error("MEDIA_UPLOAD");
    return { type: "supabase", path, token: data.token };
  }
  return { type: "local", path, url: `/api/media-local/${path}` };
}

export async function removeMedia(path: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().storage.from("wedding-media").remove([path]);
  }
}

// --- almacenamiento local (solo desarrollo) ---
const LOCAL_ROOT = join(process.cwd(), ".data", "media");

export function localMediaPath(rel: string): string | null {
  const full = normalize(join(LOCAL_ROOT, rel));
  // `sep` y no "/": en Windows normalize() devuelve rutas con "\".
  return full.startsWith(LOCAL_ROOT + sep) ? full : null;
}

export async function writeLocalMedia(rel: string, data: Buffer) {
  const full = localMediaPath(rel);
  if (!full) throw new Error("bad path");
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readLocalMedia(rel: string) {
  const full = localMediaPath(rel);
  if (!full) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export function contentTypeFor(path: string): string {
  const ext = path.split(".").pop() ?? "";
  return Object.entries(EXT).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
}

// --- álbum de invitados (bucket privado guest-album) ---
const ALBUM_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function prepareAlbumUpload(weddingId: string, contentType: string): Promise<UploadTarget> {
  if (!ALBUM_TYPES.includes(contentType)) throw new Error("MEDIA_TYPE");
  const ext = contentType.split("/")[1]!.replace("jpeg", "jpg");
  const path = `${weddingId}/album-${randomUUID().slice(0, 12)}.${ext}`;
  if (isSupabaseConfigured) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data, error } = await createAdminClient().storage.from("guest-album").createSignedUploadUrl(path);
    if (error || !data) throw new Error("MEDIA_UPLOAD");
    return { type: "supabase", path, token: data.token };
  }
  return { type: "local", path, url: `/api/media-local/${path}` };
}

/** URLs para ver fotos del álbum (privado): firmadas 1 h en Supabase; ruta local en desarrollo. */
export async function albumUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  if (!isSupabaseConfigured) return Object.fromEntries(paths.map((p) => [p, `/api/media-local/${p}`]));
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data } = await createAdminClient().storage.from("guest-album").createSignedUrls(paths, 3600);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export async function readAlbumPhoto(path: string): Promise<Buffer | null> {
  if (!isSupabaseConfigured) return readLocalMedia(path);
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data } = await createAdminClient().storage.from("guest-album").download(path);
  return data ? Buffer.from(await data.arrayBuffer()) : null;
}

export const isAlbumPath = (p: string) => /^[0-9a-f-]{36}\/album-[0-9a-f-]{12}\.(jpg|png|webp|heic|heif)$/.test(p);
