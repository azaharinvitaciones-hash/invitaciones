import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
  CRON_SECRET: z.string().min(16).optional(),
});

let cached: z.infer<typeof serverSchema> | null = null;

/** Se valida al primer uso para no romper el build cuando falta una variable opcional. */
export function serverEnv() {
  cached ??= serverSchema.parse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  });
  return cached;
}
