import { z } from "zod";

/**
 * Variables públicas (disponibles en el navegador). Next las inserta en build,
 * por eso se leen una por una y no con process.env completo.
 */
const raw = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
};

const supabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

/** URL pública del sitio (enlaces mágicos, Open Graph, enlaces de invitación). */
export const siteUrl: string = z.url().catch("http://localhost:3000").parse(raw.NEXT_PUBLIC_SITE_URL);

/** ¿Hay un proyecto de Supabase configurado? Si no, en desarrollo se usa la base local (PGlite). */
export const isSupabaseConfigured: boolean = supabaseSchema.safeParse(raw).success;

export function supabaseEnv() {
  const parsed = supabaseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      "Supabase no está configurado: completa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local",
    );
  }
  return parsed.data;
}
