"use client";

import { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { useInvT } from "@/invitation/components/lang";
import { useExperience } from "@/invitation/components/experience";
import type { EnvelopeProps } from "../types";
import { LeafStamp, Sprig } from "./botanical";

const ease = [0.65, 0, 0.35, 1] as const;

/** Sobre con cinta de lino y sello de hoja: al tocar, la cinta se suelta, la solapa abre y la tarjeta sube. */
export function JardinEnvelope({ recipient, monogram, title }: EnvelopeProps) {
  const t = useInvT().envelope;
  const { open } = useExperience();
  const reduce = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const [flapBehind, setFlapBehind] = useState(false);

  const start = () => {
    if (opening) return;
    setOpening(true);
    setTimeout(open, reduce ? 150 : 2200);
  };

  return (
    <m.div
      className="inv-paper fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 overflow-hidden px-6"
      exit={{ opacity: 0, y: "6%" }}
      transition={{ duration: 0.4, ease }}
    >
      <Sprig className="pointer-events-none absolute -top-6 -left-10 w-48 rotate-[200deg] opacity-80" />
      <Sprig className="pointer-events-none absolute -right-10 -bottom-6 w-52 opacity-80" />

      <p className="font-inv-heading text-xl text-inv-muted italic">{t.forGroup(recipient)}</p>

      <button
        type="button"
        onClick={start}
        className="relative aspect-[4/3] w-[min(86vw,400px)] [perspective:1400px]"
      >
        <span className="sr-only">{t.openLabel}</span>
        <span className="absolute inset-0 rounded-[6px] bg-inv-env shadow-[0_30px_60px_-28px_rgba(30,50,35,0.5)]" />

        <m.span
          className={`${opening ? "" : "invisible "}absolute inset-x-[7%] top-[6%] bottom-[6%] z-20 flex flex-col items-center justify-center rounded-t-[999px] rounded-b-[6px] bg-inv-paper shadow-sm`}
          animate={opening ? { y: "-60%" } : { y: 0 }}
          transition={{ delay: reduce ? 0 : 1.05, duration: reduce ? 0 : 1, ease }}
        >
          <span className="font-inv-heading text-[clamp(1.4rem,6vw,2rem)] leading-tight text-inv-ink italic">{title}</span>
        </m.span>

        <span
          className="absolute inset-0 z-30 rounded-[6px] bg-inv-env-front"
          style={{ clipPath: "polygon(0 0, 50% 50%, 100% 0, 100% 100%, 0 100%)" }}
        />

        <m.span
          className="absolute inset-x-0 top-0 h-[54%] origin-top bg-inv-env-flap"
          style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)", zIndex: flapBehind ? 10 : 40 }}
          animate={opening ? { rotateX: 180 } : { rotateX: 0 }}
          transition={{ delay: reduce ? 0 : 0.5, duration: reduce ? 0 : 0.7, ease }}
          onUpdate={(latest) => {
            if (Number(latest.rotateX ?? 0) > 90 && !flapBehind) setFlapBehind(true);
          }}
        />

        {/* Cinta de lino */}
        <m.span
          className="absolute inset-y-0 left-1/2 z-40 w-3 -translate-x-1/2 bg-inv-accent/45"
          animate={opening ? { scaleY: 0, opacity: 0 } : { scaleY: 1 }}
          transition={{ duration: reduce ? 0 : 0.45, ease }}
        />

        <m.span
          className="absolute top-[54%] left-1/2 z-50 block size-[clamp(68px,20vw,88px)] -translate-x-1/2 -translate-y-1/2"
          animate={opening ? { scale: 0.3, opacity: 0, rotate: 40 } : { rotate: [0, 4, 0, -4, 0] }}
          transition={opening ? { duration: reduce ? 0 : 0.5, ease } : { duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <LeafStamp monogram={monogram} className="size-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.18)]" />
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
