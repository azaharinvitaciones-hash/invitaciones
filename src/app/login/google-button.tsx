"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { safeNext } from "@/lib/auth/safe-next";

/**
 * Entrar con Google (Supabase OAuth, flujo PKCE).
 * Google vuelve a /auth/confirm?code=…, que crea la sesión igual que el enlace mágico.
 * Solo entran cuentas que ya existen: con el registro desactivado en Supabase, un Gmail
 * que no invitamos vuelve con error y /login muestra "sin acceso".
 */
export function GoogleButton({ next }: { next?: string }) {
  const t = getMessages();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signIn() {
    setPending(true);
    setFailed(false);
    const { getBrowserClient } = await import("@/lib/supabase/browser");
    const redirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(safeNext(next))}`;
    const { error } = await getBrowserClient().auth.signInWithOAuth({
      provider: "google",
      // select_account: deja elegir cuenta si el navegador tiene varias sesiones de Google.
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
    // Si todo va bien el navegador ya está saliendo hacia Google.
    if (error) {
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" size="lg" className="h-12 w-full gap-3 text-base" disabled={pending} onClick={signIn}>
        <GoogleLogo />
        {pending ? t.login.googleRedirecting : t.login.google}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t.login.googleError}
        </p>
      )}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
