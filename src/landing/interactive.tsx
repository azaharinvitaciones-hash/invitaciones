"use client";

import { useState, useSyncExternalStore } from "react";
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
  const field = "h-12 w-full rounded-xl border border-border bg-card px-4 text-lg tabular-nums";
  return (
    <div className="grid gap-6 rounded-[2rem] border bg-card p-6 sm:p-10 lg:grid-cols-2">
      <div className="space-y-4">
        <label className="block space-y-1">
          <span className="text-sm">{t.calculator.guests}</span>
          <input type="number" min={10} max={2000} value={guests} onChange={(e) => setGuests(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm">{t.calculator.cost}</span>
          <input type="number" min={1} max={1000} value={cost} onChange={(e) => setCost(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm">
            {t.calculator.unclear}: <strong>{unclear}%</strong>
          </span>
          <input type="range" min={0} max={40} value={unclear} onChange={(e) => setUnclear(Number(e.target.value))} className="w-full accent-[var(--gold)]" />
        </label>
      </div>
      <div className="flex flex-col justify-center gap-4 rounded-3xl bg-accent/60 p-6 text-center" aria-live="polite">
        <p>
          <span className="block font-heading text-6xl tabular-nums">{seats}</span>
          <span className="text-muted-foreground">{t.calculator.seats}</span>
        </p>
        <p>
          <span className="block font-heading text-5xl tabular-nums">{usd(money)}</span>
          <span className="text-muted-foreground">{t.calculator.money}</span>
        </p>
        <a href={salesLink(t.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="mx-auto inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-primary-foreground">
          {t.calculator.cta}
        </a>
        <p className="text-xs text-muted-foreground">{t.calculator.note}</p>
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
    <div className="grid items-start gap-10 lg:grid-cols-[400px_1fr]">
      <div className="mx-auto w-[360px] max-w-full">
        <div className="overflow-hidden rounded-[2.75rem] border-[10px] border-neutral-900 bg-white shadow-2xl">
          <LazyFrame key={code} title="Invitación de muestra" src={`/muestra/${code}`} className="h-[680px] w-full" />
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Estilo de la muestra">
          {templates.map((tp) => (
            <button
              key={tp.code}
              role="tab"
              aria-selected={code === tp.code}
              onClick={() => setCode(tp.code)}
              className={cn("rounded-full border px-3 py-1 text-sm", code === tp.code && "border-primary bg-primary text-primary-foreground")}
            >
              {tp.name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-xs">
          <a href={`/muestra/${code}`} target="_blank" className="underline underline-offset-4">
            {t.demo.open}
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
  const rows = [
    ["Familia Pérez", "Confirmado · 4", "bg-success/20"],
    ["Tía Rosa", "Confirmado · 1", "bg-success/20"],
    ["Primo Diego", "Pendiente", "bg-warning/25"],
    ["Carla y Luis", "No asistirá", "bg-destructive/10"],
  ];
  return (
    <div className="rounded-[2rem] border bg-card p-6 shadow-xl" aria-label={t.demo.panelTitle}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        {t.demo.panelTitle}
      </div>
      <p className="mt-4 font-heading text-6xl tabular-nums">
        98 <span className="text-2xl text-muted-foreground">/ 150 {p.people}</span>
      </p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-[65%] rounded-full bg-gold" />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-3 text-center">
        {[
          [p.confirmed, 41, "bg-success/15"],
          [p.pending, 12, "bg-warning/20"],
          [p.declined, 7, "bg-destructive/10"],
        ].map(([label, n, tone]) => (
          <div key={String(label)} className={cn("rounded-2xl p-3", String(tone))}>
            <p className="font-heading text-3xl tabular-nums">{n}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <ul className="mt-6 divide-y rounded-2xl border">
        {rows.map(([name, status, tone]) => (
          <li key={name} className="flex items-center justify-between px-4 py-3 text-sm">
            <span>{name}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs", tone)}>{status}</span>
          </li>
        ))}
      </ul>
      <a href={salesLink(t.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-primary-foreground">
        {t.demo.cta}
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
              "relative flex flex-col rounded-[2rem] border bg-card p-7",
              p.is_featured && "border-gold shadow-[0_30px_60px_-30px_rgba(120,90,40,0.45)] lg:-mt-4 lg:pb-11",
            )}
          >
            {p.is_featured && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold-text px-4 py-1 text-xs font-medium text-white">{t.pricing.featured}</span>
            )}
            <h3 className="font-heading text-3xl">{p.name}</h3>
            <p className="mt-1 min-h-12 text-sm text-muted-foreground">{p.description}</p>
            <p className="mt-4 font-heading text-6xl tabular-nums">{usd(p.price_usd)}</p>
            <p className="h-5 text-sm text-muted-foreground">{approx(p.price_usd) && t.pricing.approx(approx(p.price_usd)!)}</p>
            <ul className="mt-6 flex-1 space-y-2 text-sm">
              {t.pricing.rows.slice(0, 7).map((row) => {
                const v = cell(row.key, p);
                return (
                  <li key={row.key} className={cn("flex gap-2", v === false && "text-muted-foreground line-through decoration-muted-foreground/40")}>
                    <span aria-hidden>{v === false ? "–" : "✓"}</span>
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
              className={cn("mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6", p.is_featured ? "bg-primary text-primary-foreground" : "border border-primary/30")}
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
        <button type="button" onClick={() => setCompare((x) => !x)} aria-expanded={compare} className="underline underline-offset-4">
          {t.pricing.compare}
        </button>
      </div>
      {compare && (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b">
                <th className="px-4 py-3 text-left font-medium" />
                {plans.map((p) => (
                  <th key={p.code} className="px-4 py-3 font-heading text-xl font-normal">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.pricing.rows.map((row) => (
                <tr key={row.key} className="border-b last:border-0">
                  <td className="px-4 py-3">{row.label}</td>
                  {plans.map((p) => {
                    const v = cell(row.key, p);
                    return (
                      <td key={p.code} className="px-4 py-3 text-center">
                        {v === true ? <span aria-label="Incluido">✓</span> : v === false ? <span aria-label="No incluido" className="text-muted-foreground">–</span> : v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mx-auto max-w-2xl rounded-2xl border bg-card p-6">
        <h3 className="font-medium">{t.pricing.addons}</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {addons.map((a) => (
            <li key={a.code} className="flex justify-between gap-3 text-sm">
              <span>{a.name}</span>
              <span className="tabular-nums text-muted-foreground">+{usd(a.price_usd)}</span>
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
    <div className="mx-auto max-w-xl space-y-5 text-center">
      <label className="block space-y-2">
        <span className="text-sm">{t.date.label}</span>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPlan(planFor(e.target.value));
          }}
          className="h-12 w-full rounded-xl border bg-card px-4 text-lg"
        />
      </label>
      {plan && (
        <div className="space-y-3" aria-live="polite">
          {plan.days < 0 ? (
            <p>{t.date.past}</p>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-3">
                {[
                  [t.date.saveTheDate, plan.saveTheDate],
                  [t.date.invitation, plan.invitation],
                  [t.date.deadline, plan.deadline],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl border bg-card p-4">
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="mt-1 font-heading text-xl">{v}</dd>
                  </div>
                ))}
              </dl>
              {plan.days <= 90 && <p className="rounded-2xl bg-warning/20 p-4">{t.date.urgent}</p>}
            </>
          )}
          <a href={salesLink(t.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-primary-foreground">
            {t.date.cta}
          </a>
        </div>
      )}
    </div>
  );
}

export function FloatingWhatsApp() {
  return (
    <a
      href={salesLink(t.whatsappMessage)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.floating}
      title={t.floating}
      className="fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl"
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden>
        <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" />
      </svg>
    </a>
  );
}
