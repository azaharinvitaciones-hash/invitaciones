import { isSupabaseConfigured, supabaseEnv } from "@/lib/env";

/**
 * Ruta guardada en el contenido → URL pública.
 *  - "/demo/x.jpg": archivo de /public (demos y desarrollo local)
 *  - "https://…": URL absoluta
 *  - "<wedding_id>/x.jpg": bucket público `wedding-media` de Supabase Storage (o .data/media en local)
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("/") || /^https?:\/\//.test(path)) return path;
  // Desarrollo local sin Supabase: archivos en .data/media servidos por /api/media-local
  if (!isSupabaseConfigured) return `/api/media-local/${path}`;
  return `${supabaseEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/wedding-media/${path}`;
}
