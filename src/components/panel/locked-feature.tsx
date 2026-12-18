"use client";

import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { getMessages } from "@/i18n";
import { requestUpgradeAction } from "@/app/panel/actions";

/** Función fuera del paquete: se muestra bloqueada con invitación a mejorar (nunca oculta). */
export function LockedFeature({ weddingId, feature, planName }: { weddingId: string; feature: string; planName: string | null }) {
  const t = getMessages().panel.locked;
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const text = t.features[feature as keyof typeof t.features];
  return (
    <div className="rounded-xl border border-dashed border-gold/60 bg-card p-6 text-center">
      <span aria-hidden className="mx-auto flex size-10 items-center justify-center rounded-full border border-gold/60 text-gold">
        <Lock className="size-4" />
      </span>
      <p className="mt-3 font-heading text-2xl leading-tight font-medium">{planName ? t.from(planName) : t.title}</p>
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
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {t.cta}
        </button>
      )}
    </div>
  );
}
