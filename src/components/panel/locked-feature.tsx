"use client";

import { useState, useTransition } from "react";
import { Check, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { requestUpgradeAction } from "@/app/panel/actions";

/** Función fuera del paquete: se muestra bloqueada con invitación a mejorar (nunca oculta). */
export function LockedFeature({ weddingId, feature, planName }: { weddingId: string; feature: string; planName: string | null }) {
  const t = getMessages().panel.locked;
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const text = t.features[feature as keyof typeof t.features];
  return (
    <div className="rounded-lg border border-dashed border-gold/60 bg-card px-6 py-8 text-center">
      <span aria-hidden className="mx-auto flex size-10 items-center justify-center rounded-full border border-gold/60 text-gold">
        <Lock className="size-4" />
      </span>
      <p className="mt-3 font-heading text-2xl leading-tight font-medium text-balance">{planName ? t.from(planName) : t.title}</p>
      {text && <p className="mx-auto mt-2 max-w-md text-pretty text-muted-foreground">{text}</p>}
      {done ? (
        <p role="status" className="mt-5 inline-flex items-center gap-2 text-sm">
          <Check className="size-4 text-success" aria-hidden />
          {t.requested}
        </p>
      ) : (
        <Button
          disabled={pending}
          className="mt-5 min-h-11 px-5"
          onClick={() =>
            start(async () => {
              const r = await requestUpgradeAction(weddingId, feature);
              if (r.ok) setDone(true);
              else toast.error(r.error);
            })
          }
        >
          {t.cta}
        </Button>
      )}
    </div>
  );
}
