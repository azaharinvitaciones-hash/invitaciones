"use client";

import { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { useInvT } from "@/invitation/components/lang";
import { useExperience } from "@/invitation/components/experience";
import { WaxSeal } from "@/invitation/components/wax-seal";
import type { EnvelopeProps } from "../types";

const ease = [0.65, 0, 0.35, 1] as const;

/** Sobre clásico con solapa triangular y sello de cera. Al tocar: se rompe el sello, abre la solapa y sale la carta. */
export function MarfilEnvelope({ recipient, monogram, title }: EnvelopeProps) {
  const t = useInvT().envelope;
  const { open } = useExperience();
  const reduce = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const [flapBehind, setFlapBehind] = useState(false);

  const start = () => {
    if (opening) return;
    setOpening(true);
    setTimeout(open, reduce ? 150 : 2100);
  };

  return (
    <m.div
      className="inv-paper fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 px-6"
      exit={{ opacity: 0, scale: 1.06 }}
      transition={{ duration: 0.4, ease }}
    >
      <p className="font-inv-heading text-xl text-inv-muted italic">{t.forGroup(recipient)}</p>

      <button
        type="button"
        onClick={start}
        className="relative aspect-[4/3] w-[min(86vw,400px)] [perspective:1400px]"
      >
        <span className="sr-only">{t.openLabel}</span>
        {/* Interior del sobre */}
        <span className="absolute inset-0 rounded-[4px] bg-inv-env shadow-[0_30px_60px_-25px_rgba(60,40,20,0.45)]" />

        {/* Carta */}
        <m.span
          className={`${opening ? "" : "invisible "}inv-paper absolute inset-x-[7%] top-[6%] bottom-[6%] z-20 flex flex-col items-center justify-center rounded-[3px] border border-inv-accent/40 shadow-sm`}
          animate={opening ? { y: "-62%" } : { y: 0 }}
          transition={{ delay: reduce ? 0 : 0.95, duration: reduce ? 0 : 1, ease }}
        >
          <span className="font-inv-script text-[clamp(1.6rem,7vw,2.4rem)] leading-tight text-inv-ink">{title}</span>
        </m.span>

        {/* Bolsillo frontal (corte en V) */}
        <span
          className="absolute inset-0 z-30 rounded-[4px] bg-inv-env-front"
          style={{ clipPath: "polygon(0 0, 50% 52%, 100% 0, 100% 100%, 0 100%)" }}
        />
        <span
          className="absolute inset-0 z-30 rounded-[4px] opacity-60"
          style={{
            clipPath: "polygon(0 100%, 50% 48%, 100% 100%)",
            background: "linear-gradient(to top, rgba(0,0,0,0.06), transparent)",
          }}
        />

        {/* Solapa */}
        <m.span
          className="absolute inset-x-0 top-0 h-[56%] origin-top bg-inv-env-flap"
          style={{
            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
            zIndex: flapBehind ? 10 : 40,
            backfaceVisibility: "visible",
          }}
          animate={opening ? { rotateX: 180 } : { rotateX: 0 }}
          transition={{ delay: reduce ? 0 : 0.35, duration: reduce ? 0 : 0.7, ease }}
          onUpdate={(latest) => {
            const r = Number(latest.rotateX ?? 0);
            if (r > 90 && !flapBehind) setFlapBehind(true);
          }}
        />

        {/* Sello */}
        <m.span
          className="absolute top-[56%] left-1/2 z-50 block size-[clamp(72px,22vw,96px)] -translate-x-1/2 -translate-y-1/2"
          animate={opening ? { scale: [1, 1.12, 0.4], opacity: [1, 1, 0], rotate: [0, -6, 12] } : { scale: [1, 1.04, 1] }}
          transition={
            opening
              ? { duration: reduce ? 0 : 0.55, ease }
              : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
          }
        >
          <WaxSeal monogram={monogram} className="size-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.25)]" />
        </m.span>
      </button>

      <m.p
        className="text-xs tracking-[0.4em] text-inv-muted uppercase"
        animate={opening ? { opacity: 0 } : reduce ? { opacity: 1 } : { opacity: [0.45, 1, 0.45] }}
        transition={opening ? { duration: 0.2 } : { duration: 2.4, repeat: Infinity }}
      >
        {t.tapToOpen}
      </m.p>
    </m.div>
  );
}
