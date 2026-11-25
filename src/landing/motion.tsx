"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useInView } from "@/components/shared/in-view";
import { LazyFrame } from "./lazy-frame";

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
export function useReducedMotion() {
  return useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 4);

/** Número que se desliza hasta su nuevo valor. El servidor pinta el valor final. */
export function useTween(target: number, { duration = 450, from }: { duration?: number; from?: number } = {}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const start = from ?? current.current;
    if (reduce || start === target) {
      current.current = target;
      const id = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const v = Math.round(start + (target - start) * easeOut(p));
      current.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, from, reduce]);
  return shown;
}

/** Cuenta desde `from` hasta `to` cuando entra en pantalla. */
export function CountUp({ to, from = 0, className, format = String }: { to: number; from?: number; className?: string; format?: (n: number) => string }) {
  const [ref, state] = useInView<HTMLSpanElement>();
  const target = state === "in" ? to : state === "wait" ? from : to;
  const n = useTween(target, { duration: 1400 });
  return (
    <span ref={ref} className={cn("nums", className)}>
      {format(n)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Hero: la invitación en un celular y las confirmaciones que van llegando
// ---------------------------------------------------------------------------
const ARRIVALS = [
  { name: "Familia Pérez", detail: "confirmó · 4 personas", ok: true },
  { name: "Tía Rosa", detail: "confirmó · 1 persona", ok: true },
  { name: "Carla y Luis", detail: "no podrán asistir", ok: false },
] as const;

export function HeroPhone() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const timers = ARRIVALS.map((_, i) => setTimeout(() => setCount(i + 1), 1400 + i * 1100));
    return () => timers.forEach(clearTimeout);
  }, []);
  const confirmed = 93 + ARRIVALS.slice(0, count).reduce((s, a, i) => s + (a.ok ? (i === 0 ? 4 : 1) : 0), 0);
  const shown = useTween(confirmed, { duration: 600 });

  return (
    <div className="lp-enter relative mx-auto w-[min(300px,82vw)]" style={{ ["--i" as string]: 3 }}>
      <div className="overflow-hidden rounded-[2.5rem] border-[9px] border-foreground bg-card shadow-[0_40px_80px_-30px_rgba(60,40,20,0.45)]">
        <LazyFrame title="Invitación de muestra" src="/muestra/sobre-marfil" className="h-[min(580px,70svh)] w-full" />
      </div>

      {/* Contador del panel */}
      <div aria-hidden className="absolute -top-5 -right-4 rounded-2xl border bg-card/95 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(60,40,20,0.35)] backdrop-blur sm:-right-16">
        <p className="text-xs text-muted-foreground">Confirmados</p>
        <p className="nums font-heading text-3xl leading-none">
          <span className="nums">{shown}</span>
          <span className="text-lg text-muted-foreground"> / 150</span>
        </p>
      </div>

      {/* Avisos de confirmación */}
      {/* Solo los dos más recientes, colgando del borde inferior izquierdo: no tapan el sobre
          ni el botón de música de la invitación (abajo a la derecha). */}
      <ol aria-hidden className="absolute -bottom-7 -left-3 flex w-56 flex-col gap-2 sm:-left-24 sm:w-60">
        {ARRIVALS.slice(Math.max(0, count - 2), count).map((a) => (
          <li
            key={a.name}
            className="lp-toast flex items-center gap-3 rounded-2xl border bg-card/95 px-3 py-2.5 text-sm shadow-[0_18px_36px_-18px_rgba(60,40,20,0.4)] backdrop-blur"
          >
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", a.ok ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive")}>
              {a.ok ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
            </span>
            <span className="leading-tight">
              <span className="block font-medium">{a.name}</span>
              <span className="text-muted-foreground">{a.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
