"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, ArrowUpRight, Check, Minus, Plus } from "lucide-react";
import { useInView } from "@/components/shared/in-view";
import { useTween } from "./motion";
import { cn } from "@/lib/utils";
import { landing as t } from "./copy";
import { salesLink } from "./whatsapp";
import { LazyFrame } from "./lazy-frame";
import type { LandingAddon, LandingCountry, LandingPlan, LandingTemplate } from "./data";

const usd = (n: number) => `US$${n.toLocaleString("es", { maximumFractionDigits: 0 })}`;

// ---------------------------------------------------------------------------
// Calculadora: ¿cuánto cuesta un «ahí estaremos»?
// ---------------------------------------------------------------------------
export function Calculator() {
  const [guests, setGuests] = useState(150);
  const [cost, setCost] = useState(40);
  const [unclear, setUnclear] = useState(10);
  const seats = Math.round((guests * unclear) / 100);
  const money = seats * cost;
  const shownSeats = useTween(seats);
  const shownMoney = useTween(money);
  const field =
    "nums h-12 w-full rounded-xl border border-input bg-card px-4 text-lg transition-colors hover:border-gold/60 focus-visible:border-gold";
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
      <div className="space-y-6">
        <label className="block space-y-2">
          <span className="text-sm text-muted-foreground">{t.calculator.guests}</span>
          <input type="number" inputMode="numeric" min={10} max={2000} value={guests} onChange={(e) => setGuests(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className="block space-y-2">
          <span className="text-sm text-muted-foreground">{t.calculator.cost}</span>
          <input type="number" inputMode="numeric" min={1} max={1000} value={cost} onChange={(e) => setCost(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className="block space-y-3">
          <span className="flex items-baseline justify-between text-sm text-muted-foreground">
            {t.calculator.unclear}
            <strong className="nums font-heading text-2xl font-medium text-foreground">{unclear}%</strong>
          </span>
          <input
            type="range"
            min={0}
            max={40}
            value={unclear}
            onChange={(e) => setUnclear(Number(e.target.value))}
            className="lp-range w-full"
            style={{ ["--fill" as string]: `${(unclear / 40) * 100}%` }}
          />
        </label>
      </div>
      <div className="relative overflow-hidden rounded-[2rem] bg-primary p-8 text-center text-primary-foreground sm:p-10" aria-live="polite">
        <div aria-hidden className="inv-paper absolute inset-0 opacity-40 mix-blend-soft-light" style={{ ["--inv-bg" as string]: "transparent" }} />
        <div className="relative space-y-6">
          <p>
            <span className="nums block font-heading text-7xl leading-none sm:text-8xl">{shownSeats}</span>
            <span className="mt-2 block text-primary-foreground/75">{t.calculator.seats}</span>
          </p>
          <div aria-hidden className="mx-auto h-px w-16 bg-gold" />
          <p>
            <span className="nums block font-heading text-5xl leading-none text-gold sm:text-6xl">{usd(shownMoney)}</span>
            <span className="mt-2 block text-primary-foreground/75">{t.calculator.money}</span>
          </p>
          <a
            href={salesLink(t.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="group mx-auto inline-flex min-h-12 items-center gap-2 rounded-full bg-primary-foreground px-6 text-primary transition-colors hover:bg-gold hover:text-primary"
          >
            {t.calculator.cta}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </a>
          <p className="text-xs text-primary-foreground/65">{t.calculator.note}</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Demo: invitación real (muestra) en un celular + panel de la pareja
// ---------------------------------------------------------------------------
export function DemoShowcase({ templates }: { templates: LandingTemplate[] }) {
  const [code, setCode] = useState(templates[0]?.code ?? "sobre-marfil");
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[400px_1fr] lg:gap-16">
      <div className="mx-auto w-[360px] max-w-full">
        <div className="overflow-hidden rounded-[2.75rem] border-[10px] border-foreground bg-card shadow-[0_40px_80px_-30px_rgba(60,40,20,0.45)]">
          <LazyFrame key={code} title="Invitación de muestra" src={`/muestra/${code}`} className="h-[min(680px,76svh)] w-full" />
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2" role="group" aria-label="Estilo de la muestra">
          {templates.map((tp) => (
            <button
              key={tp.code}
              type="button"
              aria-pressed={code === tp.code}
              onClick={() => setCode(tp.code)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm transition-[background-color,color,border-color] duration-200",
                code === tp.code ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50",
              )}
            >
              {tp.name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-sm">
          <a href={`/muestra/${code}`} target="_blank" className="inline-flex min-h-10 items-center gap-1.5 underline decoration-gold underline-offset-4 hover:decoration-2">
            {t.demo.open}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </p>
      </div>
      <PanelMock />
    </div>
  );
}

/** Ilustración del panel de la pareja (datos de ejemplo, explícitamente ficticios). */
function PanelMock() {
  const p = t.demo.panel;
  const [ref, state] = useInView<HTMLDivElement>("0px 0px -25% 0px");
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (state !== "in") return;
    const id = setTimeout(() => setLive(true), 1600);
    return () => clearTimeout(id);
  }, [state]);
  const people = useTween(live ? 100 : 98, { duration: 700 });
  const stats = [
    { label: p.confirmed, n: live ? 42 : 41, tone: "bg-success/12" },
    { label: p.pending, n: live ? 11 : 12, tone: "bg-warning/18" },
    { label: p.declined, n: 7, tone: "bg-destructive/8" },
  ];
  const ok = "bg-success/15 text-[oklch(0.42_0.1_150)]";
  const rows = [
    { name: "Familia Pérez", status: "Confirmado · 4", tone: ok },
    { name: "Tía Rosa", status: "Confirmado · 1", tone: ok },
    live
      ? { name: "Primo Diego", status: "Confirmado · 2", tone: ok, fresh: true }
      : { name: "Primo Diego", status: "Pendiente", tone: "bg-warning/25 text-[oklch(0.42_0.08_70)]" },
    { name: "Carla y Luis", status: "No asistirá", tone: "bg-destructive/10 text-destructive" },
  ];
  return (
    <div ref={ref} data-inview={state} className="rounded-[2rem] border bg-card p-6 shadow-[0_40px_80px_-40px_rgba(60,40,20,0.35)] sm:p-8" aria-label={t.demo.panelTitle}>
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          {t.demo.panelTitle}
        </span>
        <span className={cn("hidden text-xs transition-opacity duration-500 sm:inline", live ? "opacity-100" : "opacity-0")} aria-hidden={!live}>
          Primo Diego acaba de confirmar
        </span>
      </div>
      <p className="nums mt-5 font-heading text-6xl leading-none">
        <span className="nums">{people}</span>
        <span className="text-2xl text-muted-foreground"> / 150</span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{p.people}</p>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
        <div
          className="lp-bar h-full w-full rounded-full bg-gold transition-transform"
          style={{ transform: state === "wait" ? undefined : `scaleX(${live ? 0.667 : 0.653})` }}
        />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2 text-center sm:gap-3">
        {stats.map((s) => (
          <div key={s.label} className={cn("rounded-2xl px-2 py-3", s.tone)}>
            <p className="nums font-heading text-3xl">
              <span key={s.n} className="inv-tick">
                {s.n}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      <ul className="mt-6 divide-y rounded-2xl border">
        {rows.map((r) => (
          <li key={r.name} className={cn("flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors duration-700", "fresh" in r && r.fresh && "bg-success/6")}>
            <span>{r.name}</span>
            <span key={r.status} className={cn("inv-tick rounded-full px-2.5 py-0.5 text-xs font-medium", r.tone)}>
              {r.status}
            </span>
          </li>
        ))}
      </ul>
      <a
        href={salesLink(t.whatsappMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className="group mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {t.demo.cta}
        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
      </a>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Precios con equivalente aproximado en la moneda del visitante
// ---------------------------------------------------------------------------
const TZ_COUNTRY: [RegExp, string][] = [
  [/^America\/Bogota$/, "CO"],
  [/^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ojinaga|Hermosillo|Mazatlan|Bahia_Banderas|Tijuana)$/, "MX"],
  [/^America\/Guayaquil$/, "EC"],
  [/^America\/Guatemala$/, "GT"],
  [/^America\/(Santiago|Punta_Arenas)$/, "CL"],
  [/^America\/Lima$/, "PE"],
  [/^America\/Argentina\//, "AR"],
  [/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana)/, "US"],
];

function guessCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return TZ_COUNTRY.find(([re]) => re.test(tz))?.[1] ?? "";
  } catch {
    return "";
  }
}
const subscribeNoop = () => () => {};

export function Pricing({ plans, addons, countries }: { plans: LandingPlan[]; addons: LandingAddon[]; countries: LandingCountry[] }) {
  const guessed = useSyncExternalStore(subscribeNoop, guessCountry, () => "");
  const [manual, setManual] = useState<string | null>(null);
  const code = manual ?? guessed;
  const country = countries.find((c) => c.country_code === code);
  const approx = (usdAmount: number) =>
    country && country.usd_rate && country.currency !== "USD"
      ? new Intl.NumberFormat("es", { style: "currency", currency: country.currency, maximumFractionDigits: 0 }).format(usdAmount * country.usd_rate)
      : null;
  const [compare, setCompare] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <label htmlFor="currency">{t.pricing.currency}</label>
        <select id="currency" value={code} onChange={(e) => setManual(e.target.value)} className="h-10 rounded-full border bg-card px-4">
          <option value="">USD</option>
          {countries.map((c) => (
            <option key={c.country_code} value={c.country_code}>
              {c.name} ({c.currency})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((p) => (
          <article
            key={p.code}
            className={cn(
              "relative flex flex-col rounded-[2rem] border p-7 sm:p-8",
              p.is_featured
                ? "border-primary bg-primary text-primary-foreground shadow-[0_40px_80px_-35px_rgba(60,40,20,0.6)] lg:-my-4 lg:py-12"
                : "bg-card",
            )}
          >
            {p.is_featured && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold px-4 py-1 text-xs font-medium text-primary">{t.pricing.featured}</span>
            )}
            <h3 className="font-heading text-3xl">{p.name}</h3>
            <p className={cn("mt-1 min-h-12 text-sm", p.is_featured ? "text-primary-foreground/75" : "text-muted-foreground")}>{p.description}</p>
            <p className="nums mt-4 font-heading text-6xl">{usd(p.price_usd)}</p>
            <p className={cn("nums h-5 text-sm", p.is_featured ? "text-primary-foreground/75" : "text-muted-foreground")}>
              {approx(p.price_usd) && t.pricing.approx(approx(p.price_usd)!)}
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm">
              {t.pricing.rows.slice(0, 7).map((row) => {
                const v = cell(row.key, p);
                return (
                  <li key={row.key} className={cn("flex gap-2.5", v === false && (p.is_featured ? "text-primary-foreground/70 line-through" : "text-muted-foreground line-through"))}>
                    {v === false ? (
                      <Minus className="mt-0.5 size-4 shrink-0" aria-label="No incluido" />
                    ) : (
                      <Check className={cn("mt-0.5 size-4 shrink-0", p.is_featured ? "text-gold" : "text-gold-text")} aria-hidden />
                    )}
                    <span>
                      {row.label}
                      {typeof v === "string" ? ` · ${v}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
            <a
              href={salesLink(`¡Hola! Me interesa el paquete ${p.name}. ${t.whatsappMessage}`)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 transition-colors duration-200",
                p.is_featured ? "bg-gold text-primary hover:bg-primary-foreground" : "border border-primary/30 hover:border-primary hover:bg-primary hover:text-primary-foreground",
              )}
            >
              {t.pricing.choose(p.name)}
            </a>
          </article>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {t.pricing.approxNote}
        {country ? ` ${t.pricing.payments(country.payment_methods.join(", "))}` : ""}
      </p>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setCompare((x) => !x)}
          aria-expanded={compare}
          aria-controls="compare-table"
          className="inline-flex min-h-11 items-center gap-2 underline decoration-gold underline-offset-4 hover:decoration-2"
        >
          {t.pricing.compare}
          <Plus className={cn("size-4 transition-transform duration-300", compare && "rotate-45")} aria-hidden />
        </button>
      </div>
      {compare && (
        <div id="compare-table" className="lp-enter overflow-x-auto rounded-2xl border bg-card" style={{ ["--i" as string]: -4 }}>
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">{t.pricing.compare}</caption>
            <thead>
              <tr className="border-b">
                <th className="px-4 py-3 text-left font-medium">
                  <span className="sr-only">Función</span>
                </th>
                {plans.map((p) => (
                  <th key={p.code} className="px-4 py-3 font-heading text-xl font-normal">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.pricing.rows.map((row) => (
                <tr key={row.key} className="border-b transition-colors last:border-0 hover:bg-muted/50">
                  <th scope="row" className="px-4 py-3 text-left font-normal">{row.label}</th>
                  {plans.map((p) => {
                    const v = cell(row.key, p);
                    return (
                      <td key={p.code} className="px-4 py-3 text-center">
                        {v === true ? (
                          <Check className="mx-auto size-4 text-gold-text" aria-label="Incluido" />
                        ) : v === false ? (
                          <Minus className="mx-auto size-4 text-muted-foreground" aria-label="No incluido" />
                        ) : (
                          v
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mx-auto max-w-2xl">
        <h3 className="text-center font-heading text-2xl">{t.pricing.addons}</h3>
        <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {addons.map((a) => (
            <li key={a.code} className="flex items-baseline justify-between gap-3 border-b border-dashed py-2.5 text-sm">
              <span>{a.name}</span>
              <span className="nums text-muted-foreground">+{usd(a.price_usd)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function cell(key: string, p: LandingPlan): boolean | string {
  const f = p.features;
  if (key === "base" || key === "rsvp") return true;
  if (key === "export_level") return f.export_level === "completa" ? t.pricing.complete : t.pricing.basic;
  if (key === "design_rounds") return `${Number(f.design_rounds ?? 1)}${f.express_round ? " + express" : ""}`;
  if (key === "online_months") return t.pricing.months(Number(f.online_months ?? 6));
  if (key === "gallery") return f.gallery === true;
  if ((key === "photo_album" || key === "second_language") && f[key] !== true) return t.pricing.addon;
  return f[key] === true;
}

// ---------------------------------------------------------------------------
// ¿Cuándo es tu boda? (fechas sugeridas + urgencia relativa)
// ---------------------------------------------------------------------------
type DatePlan = { days: number; saveTheDate: string; invitation: string; deadline: string };

/** Fechas sugeridas a partir de la fecha de la boda (se calcula al elegirla, no durante el render). */
function planFor(date: string): DatePlan | null {
  if (!date) return null;
  const d = new Date(`${date}T12:00:00`);
  const now = new Date();
  const days = Math.round((d.getTime() - now.getTime()) / 86_400_000);
  const minus = (n: number) => new Date(d.getTime() - n * 86_400_000);
  const fmt = (x: Date) => new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" }).format(x);
  const clamp = (x: Date) => (x < now ? "¡Lo antes posible!" : fmt(x));
  return { days, saveTheDate: clamp(minus(180)), invitation: clamp(minus(56)), deadline: clamp(minus(21)) };
}

export function WeddingDateTool() {
  const [date, setDate] = useState("");
  const [plan, setPlan] = useState<DatePlan | null>(null);
  return (
    <div className="mx-auto max-w-2xl space-y-8 text-center">
      <label className="mx-auto block max-w-sm space-y-2">
        <span className="text-sm text-muted-foreground">{t.date.label}</span>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPlan(planFor(e.target.value));
          }}
          className="nums h-14 w-full rounded-xl border border-input bg-card px-4 text-center text-lg transition-colors hover:border-gold/60 focus-visible:border-gold"
        />
      </label>
      {plan && (
        <div key={date} data-inview="in" className="space-y-6" aria-live="polite">
          {plan.days < 0 ? (
            <p className="lp-step">{t.date.past}</p>
          ) : (
            <>
              <dl className="relative grid gap-6 text-left sm:grid-cols-3 sm:gap-4 sm:text-center">
                <span aria-hidden className="absolute top-2 left-[7px] h-[calc(100%-1rem)] w-px bg-gold/50 sm:top-[7px] sm:left-[16%] sm:h-px sm:w-[68%]" />
                {[
                  [t.date.saveTheDate, plan.saveTheDate],
                  [t.date.invitation, plan.invitation],
                  [t.date.deadline, plan.deadline],
                ].map(([k, v], i) => (
                  <div key={k} className="lp-step relative pl-8 sm:pt-8 sm:pl-0" style={{ ["--i" as string]: i }}>
                    <span aria-hidden className="absolute top-0.5 left-0 size-[15px] rounded-full border-2 border-gold bg-background sm:top-0 sm:left-1/2 sm:-translate-x-1/2" />
                    <dt className="text-sm text-muted-foreground">{k}</dt>
                    <dd className="nums mt-1 font-heading text-2xl">{v}</dd>
                  </div>
                ))}
              </dl>
              {plan.days <= 90 && (
                <p className="lp-step rounded-2xl border border-warning/50 bg-warning/15 p-4" style={{ ["--i" as string]: 3 }}>
                  {t.date.urgent}
                </p>
              )}
            </>
          )}
          <a
            href={salesLink(t.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="lp-step group inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/90"
            style={{ ["--i" as string]: 3 }}
          >
            {t.date.cta}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </a>
        </div>
      )}
    </div>
  );
}

/** Aparece cuando los botones del hero ya no se ven, para no tapar el CTA principal en el celular. */
export function FloatingWhatsApp() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const target = document.getElementById("hero-cta");
    if (!target) return;
    const io = new IntersectionObserver(([e]) => setShow(!e?.isIntersecting));
    io.observe(target);
    return () => io.disconnect();
  }, []);
  return (
    <a
      href={salesLink(t.whatsappMessage)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.floating}
      title={t.floating}
      data-show={show}
      tabIndex={show ? undefined : -1}
      className="lp-float fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_12px_28px_-8px_rgba(18,140,70,0.55)]"
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden>
        <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" />
      </svg>
    </a>
  );
}
