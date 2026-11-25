"use client";

import { useState, useTransition } from "react";
import { getMessages } from "@/i18n";
import { requestUpgradeAction } from "@/app/panel/actions";

/** Función fuera del paquete: se muestra bloqueada con invitación a mejorar (nunca oculta). */
export function LockedFeature({ weddingId, feature, planName }: { weddingId: string; feature: string; planName: string | null }) {
  const t = getMessages().panel.locked;
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const text = t.features[feature as keyof typeof t.features];
  return (
    <div className="rounded-3xl border border-dashed border-gold/60 bg-card p-6 text-center">
      <p aria-hidden className="text-3xl">🔒</p>
      <p className="mt-2 font-heading text-2xl">{planName ? t.from(planName) : t.title}</p>
      {text && <p className="mx-auto mt-2 max-w-md text-muted-foreground">{text}</p>}
      {done ? (
        <p role="status" className="mt-4 text-sm">
          {t.requested}
        </p>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setDone((await requestUpgradeAction(weddingId, feature)).ok))}
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm text-primary-foreground"
        >
          {t.cta}
        </button>
      )}
    </div>
  );
}
