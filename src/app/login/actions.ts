"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/auth/safe-next";
import { getMessages } from "@/i18n";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

const schema = z.object({
  email: z.email().max(254),
  next: z.string().max(500).optional(),
});

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const t = getMessages();
  const parsed = schema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: t.login.invalidEmail };

  const next = safeNext(parsed.data.next);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      // Solo entran usuarios que invitamos nosotros: no hay registro abierto.
      shouldCreateUser: false,
      emailRedirectTo: `${siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });

  if (error?.status === 429) return { status: "error", message: t.login.rateLimited };
  // Cualquier otro error (p. ej. correo no registrado) se responde igual que el éxito
  // para no revelar qué correos tienen cuenta.
  return { status: "sent" };
}
