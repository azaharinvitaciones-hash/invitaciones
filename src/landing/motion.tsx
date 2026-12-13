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
// Datos ficticios de ejemplo. `seats` suma al contador solo cuando confirman.
const ARRIVALS = [
  { name: "Familia Pérez", detail: "confirmó · 4 personas", ok: true, seats: 4 },
  { name: "Tía Rosa", detail: "confirmó · 1 persona", ok: true, seats: 1 },
  { name: "Carla y Luis", detail: "no podrán asistir", ok: false, seats: 0 },
  { name: "Primo Diego", detail: "confirmó · 2 personas", ok: true, seats: 2 },
  { name: "Abuela Marta", detail: "confirmó · 1 persona", ok: true, seats: 1 },
  { name: "Familia Gómez", detail: "confirmó · 3 personas", ok: true, seats: 3 },
  { name: "Andrés R.", detail: "no podrá asistir", ok: false, seats: 0 },
  { name: "Sofía y Mateo", detail: "confirmaron · 2 personas", ok: true, seats: 2 },
] as const;
const BASE = 86;
const FIRST_MS = 1400;
const EVERY_MS = 2400;
/** Separación vertical entre avisos (alto del aviso + espacio). */
const SLOT = "calc(100% + 0.5rem)";

/** Confirmados en el ciclo actual hasta el aviso `idx` (incluido). */
const confirmedAt = (idx: number) => BASE + ARRIVALS.slice(0, idx + 1).reduce((s, a) => s + a.seats, 0);

export function HeroPhone() {
  // step = cuántos avisos han llegado (0 = ninguno). Avanza en bucle mientras el hero se ve.
  const [step, setStep] = useState(0);
  const [ref, setRef] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref) return;
    let visible = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (visible && document.visibilityState === "visible") timer = setTimeout(tick, ms);
    };
    const tick = () => {
      setStep((s) => s + 1);
      schedule(EVERY_MS);
    };
    // Pausa fuera de pantalla o con la pestaña oculta (no gasta batería en un bucle que nadie ve).
    const io = new IntersectionObserver(([e]) => {
      visible = Boolean(e?.isIntersecting);
      if (visible) schedule(EVERY_MS / 2);
      else clearTimeout(timer);
    });
    io.observe(ref);
    const onVis = () => (document.visibilityState === "visible" ? schedule(EVERY_MS / 2) : clearTimeout(timer));
    document.addEventListener("visibilitychange", onVis);
    schedule(FIRST_MS);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ref]);

  const n = ARRIVALS.length;
  const idx = (step - 1) % n;
  const cycle = Math.floor((step - 1) / n);
  // Los tres más recientes: 0 = el nuevo (abajo), 1 = el anterior, 2 = el que se va.
  const shownSteps = [step, step - 1, step - 2].filter((s) => s >= 1);

  return (
    <div ref={setRef} className="az-phone-in relative mx-auto w-[min(300px,82vw)]">
      <div className="relative overflow-hidden rounded-[2.5rem] border-[9px] border-[#1C2319] bg-card shadow-[0_50px_90px_-30px_rgb(0_0_0/0.6)] ring-1 ring-champana/20">
        <LazyFrame title="Invitación de muestra" src="/muestra/sobre-marfil" className="h-[min(540px,64svh)] w-full sm:h-[min(580px,70svh)]" />
        {/* En pantallas táctiles el iframe atraparía el scroll: un toque abre la muestra a pantalla completa. */}
        <a href="/muestra/sobre-marfil" target="_blank" aria-label="Abrir la invitación de muestra" className="absolute inset-0 hidden pointer-coarse:block" />
      </div>

      {/* Contador del panel: se reinicia (sin animar hacia atrás) al empezar cada vuelta */}
      <div aria-hidden className="absolute -top-5 -right-4 rounded-md border border-champana/60 bg-marfil px-4 py-3 text-bosque shadow-[0_24px_44px_-20px_rgb(0_0_0/0.55)] sm:-right-16">
        <p className="text-[0.68rem] font-medium tracking-[0.2em] text-salvia uppercase">Confirmados</p>
        <p className="nums font-heading text-3xl leading-none">
          <Counter key={cycle} value={step === 0 ? BASE : confirmedAt(idx)} />
          <span className="text-lg text-salvia"> / 150</span>
        </p>
      </div>

      {/* Avisos en bucle, colgando del borde inferior izquierdo: no tapan el sobre ni el botón de
          música de la invitación (abajo a la derecha). El nuevo entra abajo y empuja al anterior. */}
      <ol aria-hidden className="absolute -bottom-7 -left-3 h-[3.6rem] w-56 sm:-left-24 sm:w-60">
        {shownSteps.map((s, slot) => {
          const a = ARRIVALS[(s - 1) % n]!;
          return (
            <li
              key={s}
              className="lp-toast-slot absolute inset-x-0 bottom-0"
              style={{ transform: `translateY(calc(-${slot} * ${SLOT}))`, opacity: slot === 2 ? 0 : 1 }}
            >
              <div className="lp-toast flex items-center gap-3 rounded-md border border-champana/60 bg-marfil px-3 py-2.5 text-sm text-bosque shadow-[0_22px_40px_-18px_rgb(0_0_0/0.55)]">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", a.ok ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive")}>
                  {a.ok ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                </span>
                <span className="leading-tight">
                  <span className="block font-medium">{a.name}</span>
                  <span className="text-salvia">{a.detail}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Counter({ value }: { value: number }) {
  const shown = useTween(value, { duration: 600 });
  return <span>{shown}</span>;
}
