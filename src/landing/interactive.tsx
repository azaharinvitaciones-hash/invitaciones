"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, ArrowUpRight, Check, Minus, Plus } from "lucide-react";
import { useInView } from "@/components/shared/in-view";
import { useTween } from "./motion";
import { cn } from "@/lib/utils";
import { landing as t } from "./copy";
import { salesLink } from "./whatsapp";
import { LazyFrame } from "./lazy-frame";
import { Filete } from "@/components/shared/brand";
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
    "nums h-12 w-full rounded-sm border border-input bg-card px-4 text-lg transition-colors hover:border-gold/60 focus-visible:border-gold";
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
      <div className="space-y-6">
        <label className="block space-y-2">
          <span className="text-sm text-muted-foreground">{t.calculator.guests}</span>
          <input type="number" inputMode="numeric" min={10} max={2000} value={guests} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setGuests(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className="block space-y-2">
          <span className="text-sm text-muted-foreground">{t.calculator.cost}</span>
          <input type="number" inputMode="numeric" min={1} max={1000} value={cost} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setCost(Math.max(0, Number(e.target.value)))} className={field} />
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
      <div className="relative isolate overflow-hidden rounded-md bg-bosque px-6 py-8 text-center text-crema shadow-[0_40px_80px_-45px_rgb(31_39_28/0.8)] sm:p-10" aria-live="polite">
        <div aria-hidden className="az-pattern absolute inset-0 -z-10 opacity-[0.14]" />
        <div className="relative space-y-6">
          <p>
            <span className="nums block font-heading text-7xl leading-none sm:text-8xl">{shownSeats}</span>
            <span className="mt-2 block text-crema/80">{t.calculator.seats}</span>
          </p>
          <Filete className="mx-auto w-36 text-[0.85rem]" />
          <p>
            <span className="nums block font-heading text-5xl leading-none text-champana sm:text-6xl">{usd(shownMoney)}</span>
            <span className="mt-2 block text-crema/80">{t.calculator.money}</span>
          </p>
          <a
            href={salesLink(t.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="group mx-auto inline-flex min-h-12 items-center gap-2 rounded-sm bg-champana px-6 text-bosque transition-colors hover:bg-crema"
          >
            {t.calculator.cta}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </a>
          <p className="text-xs text-crema/70">{t.calculator.note}</p>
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
    <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[400px_1fr] lg:gap-16">
      <div className="mx-auto w-[min(330px,100%)] min-w-0 lg:w-[360px]">
        <div className="relative overflow-hidden rounded-[2.5rem] border-[9px] border-[#1C2319] bg-card shadow-[0_40px_80px_-30px_rgb(31_39_28/0.5)] lg:rounded-[2.75rem] lg:border-[10px]">
          <LazyFrame key={code} title="Invitación de muestra" src={`/muestra/${code}`} className="h-[min(600px,64svh)] w-full lg:h-[min(680px,76svh)]" />
          {/* En pantallas táctiles, un iframe del tamaño de la pantalla atrapa el dedo al hacer scroll.
              Ahí la muestra se abre entera (como la verá el invitado) con un toque. */}
          <a
            href={`/muestra/${code}`}
            target="_blank"
            aria-label={`${t.demo.open}: ${templates.find((x) => x.code === code)?.name ?? ""}`}
            className="absolute inset-0 hidden pointer-coarse:block"
          />
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2" role="group" aria-label="Estilo de la muestra">
          {templates.map((tp) => (
            <button
              key={tp.code}
              type="button"
              aria-pressed={code === tp.code}
              onClick={() => setCode(tp.code)}
              className={cn(
                "min-h-11 rounded-sm border px-4 text-sm transition-[background-color,color,border-color] duration-200",
                code === tp.code ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50",
              )}
            >
              {tp.name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-sm">
          <a href={`/muestra/${code}`} target="_blank" className="inline-flex min-h-11 items-center gap-1.5 underline decoration-gold underline-offset-4 hover:decoration-2">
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
    if (state !== "in" && state !== "shown") return;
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
    <div ref={ref} data-inview={state} className="rounded-md border bg-card p-6 shadow-[0_40px_80px_-44px_rgb(31_39_28/0.45)] sm:p-8" aria-label={t.demo.panelTitle}>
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
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="lp-bar h-full w-full rounded-full bg-gold transition-transform"
          style={{ transform: state === "wait" ? undefined : `scaleX(${live ? 0.667 : 0.653})` }}
        />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2 text-center sm:gap-3">
        {stats.map((s) => (
          <div key={s.label} className={cn("rounded-sm px-2 py-3", s.tone)}>
            <p className="nums font-heading text-3xl">
              <span key={s.n} className="inv-tick">
                {s.n}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      <ul className="mt-6 divide-y rounded-sm border">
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
        className="group mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/90"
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
  // El sello «Recomendado» se estampa cuando los paquetes entran en pantalla.
  const [gridRef, gridState] = useInView<HTMLDivElement>("0px 0px -20% 0px");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm">
        <label htmlFor="currency">{t.pricing.currency}</label>
        <select id="currency" value={code} onChange={(e) => setManual(e.target.value)} className="h-11 max-w-full rounded-sm border bg-card px-4 text-base sm:h-10 sm:text-sm">
          <option value="">USD</option>
          {countries.map((c) => (
            <option key={c.country_code} value={c.country_code}>
              {c.name} ({c.currency})
            </option>
          ))}
        </select>
      </div>

      <div ref={gridRef} data-inview={gridState} className="grid gap-5 lg:grid-cols-3">
        {plans.map((p) => (
          <article
            key={p.code}
            className={cn(
              "relative isolate flex flex-col overflow-visible rounded-md border p-6 sm:p-8",
              p.is_featured
                ? "border-bosque bg-bosque text-crema shadow-[0_44px_80px_-40px_rgb(31_39_28/0.85)] max-lg:order-first max-lg:pt-9 lg:-my-4 lg:py-12"
                : "bg-card",
            )}
          >
            {p.is_featured && (
              <span className="az-stamp absolute -top-3 left-1/2 -translate-x-1/2 rounded-sm border border-oro bg-champana px-4 py-1 text-xs font-medium tracking-[0.18em] text-bosque uppercase">{t.pricing.featured}</span>
            )}
            <h3 className="font-heading text-3xl">{p.name}</h3>
            <p className={cn("mt-1 min-h-12 text-sm", p.is_featured ? "text-crema/80" : "text-muted-foreground")}>{p.description}</p>
            <p className="nums mt-4 font-heading text-[3.25rem] leading-tight sm:text-6xl">{usd(p.price_usd)}</p>
            <p className={cn("nums h-5 text-sm", p.is_featured ? "text-crema/80" : "text-muted-foreground")}>
              {approx(p.price_usd) && t.pricing.approx(approx(p.price_usd)!)}
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm">
              {t.pricing.rows.slice(0, 7).map((row) => {
                const v = cell(row.key, p);
                return (
                  <li key={row.key} className={cn("flex gap-2.5", v === false && (p.is_featured ? "text-crema/65 line-through" : "text-muted-foreground line-through"))}>
                    {v === false ? (
                      <Minus className="mt-0.5 size-4 shrink-0" aria-label="No incluido" />
                    ) : (
                      <Check className={cn("mt-0.5 size-4 shrink-0", p.is_featured ? "text-champana" : "text-gold-text")} aria-hidden />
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
                "mt-8 inline-flex min-h-12 items-center justify-center rounded-sm px-6 transition-colors duration-200",
                p.is_featured ? "bg-champana text-bosque hover:bg-crema" : "border border-primary/30 hover:border-primary hover:bg-primary hover:text-primary-foreground",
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
        <div id="compare-table" className="lp-enter rounded-md border bg-card sm:overflow-x-auto" style={{ ["--i" as string]: -4 }}>
          {/* En el celular cada función ocupa una fila a lo ancho con los tres paquetes debajo, y los nombres de
              los paquetes quedan fijos bajo el encabezado: se lee de arriba abajo, sin deslizar de lado.
              Los roles ARIA conservan la tabla para lectores de pantalla aunque cambie el display. */}
          <table role="table" className="w-full text-sm max-sm:block">
            <caption className="sr-only">{t.pricing.compare}</caption>
            <thead role="rowgroup" className="max-sm:sticky max-sm:top-[4.25rem] max-sm:z-10 max-sm:block max-sm:rounded-t-md max-sm:bg-card">
              <tr role="row" className="border-b max-sm:grid max-sm:grid-cols-3">
                <th role="columnheader" className="px-4 py-3 text-left font-medium max-sm:sr-only">
                  <span className="sr-only">Función</span>
                </th>
                {plans.map((p) => (
                  <th key={p.code} role="columnheader" className="px-2 py-3 font-heading text-lg leading-tight font-normal sm:px-4 sm:text-xl">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-sm:block">
              {t.pricing.rows.map((row) => (
                <tr key={row.key} role="row" className="border-b transition-colors last:border-0 hover:bg-muted/50 max-sm:grid max-sm:grid-cols-3">
                  <th role="rowheader" scope="row" className="px-4 py-3 text-left font-normal max-sm:col-span-3 max-sm:pb-1">
                    {row.label}
                  </th>
                  {plans.map((p) => {
                    const v = cell(row.key, p);
                    return (
                      <td key={p.code} role="cell" className="px-2 py-3 text-center max-sm:pt-1 max-sm:text-muted-foreground sm:px-4">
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
          className="nums block h-14 w-full min-w-0 appearance-none rounded-sm border border-input bg-card pr-4 pl-11 text-center text-lg transition-colors hover:border-gold/60 focus-visible:border-gold [&::-webkit-date-and-time-value]:text-center [&::-webkit-datetime-edit]:block [&::-webkit-datetime-edit]:w-full [&::-webkit-datetime-edit]:text-center"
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
                    <dd className="nums mt-0.5 font-heading text-[1.6rem] leading-tight sm:mt-1 sm:text-2xl">{v}</dd>
                  </div>
                ))}
              </dl>
              {plan.days <= 90 && (
                <p className="lp-step rounded-sm border border-warning/50 bg-warning/15 p-4" style={{ ["--i" as string]: 3 }}>
                  {t.date.urgent}
                </p>
              )}
            </>
          )}
          <a
            href={salesLink(t.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="lp-step group inline-flex min-h-12 items-center gap-2 rounded-sm bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/90"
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
