import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Clock, PenLine, Plus, ReceiptText, ShieldCheck, X } from "lucide-react";
import { getMessages } from "@/i18n";
import { landing as t } from "@/landing/copy";
import { loadLandingData } from "@/landing/data";
import { salesLink, SALES_NUMBER } from "@/landing/whatsapp";
import { flag, testimonials } from "@/landing/testimonials";
import { Calculator, DemoShowcase, FloatingWhatsApp, Pricing, WeddingDateTool } from "@/landing/interactive";
import { CountUp, HeroPhone } from "@/landing/motion";
import { LazyFrame } from "@/landing/lazy-frame";
import { SmoothAnchors } from "@/landing/smooth-anchors";
import { InView } from "@/components/shared/in-view";
import { Filete, Flower, Laurel, Logo, LogoHorizontal, ScriptA } from "@/components/shared/brand";
import { cn } from "@/lib/utils";

const brandMsg = getMessages().brand;
const brand = brandMsg.name;

export const metadata: Metadata = {
  title: { absolute: `${brand} · Invitaciones de boda digitales con confirmaciones por WhatsApp` },
  description: t.hero.lead,
  robots: { index: true, follow: true },
  openGraph: { title: `${brand} · ${t.hero.title}`, description: t.hero.lead, type: "website", locale: "es_419", siteName: brand },
};

/** La barra del navegador del celular toma el verde del encabezado: la página arranca sin un corte crema arriba. */
export const viewport: Viewport = { themeColor: "#2F3A2A" };

const wa = salesLink(t.whatsappMessage);

/** Filete que se dibuja desde la flor hacia afuera cuando entra en pantalla. */
function Ornament({ className }: { className?: string }) {
  return (
    <InView aria-hidden className={cn("mx-auto w-40", className)}>
      <Filete className="az-draw text-[0.95rem]" />
    </InView>
  );
}

function SectionTitle({
  title,
  accent,
  lead,
  id,
  align = "center",
  ornament = false,
}: {
  title: string;
  accent?: string;
  lead?: string;
  id?: string;
  align?: "center" | "left";
  ornament?: boolean;
}) {
  return (
    <InView className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <h2 id={id} className="az-write font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05] tracking-[-0.005em]">
        {title} {accent && <span className="block text-gold-text italic sm:inline">{accent}</span>}
      </h2>
      {ornament && <Ornament className="mt-6" />}
      {lead && <p className="mt-4 text-base text-muted-foreground sm:mt-5 sm:text-lg">{lead}</p>}
    </InView>
  );
}

const btn =
  "group inline-flex min-h-14 items-center justify-center gap-2.5 rounded-sm px-8 text-base tracking-[0.01em] transition-[background-color,color,border-color,box-shadow,scale] duration-300 active:scale-[0.98] active:duration-100";

const navLink =
  "relative py-2 transition-colors after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-gold after:transition-transform after:duration-300 hover:after:scale-x-100";

const GUARANTEE_ICONS = [Clock, PenLine, ShieldCheck, ReceiptText];

/** Landing comercial. Identidad: manual de marca Azahar v1.0. Estructura: docs/landing-referencia.md. */
export default async function LandingPage() {
  const data = await loadLandingData();
  const minPrice = Math.min(...data.plans.map((p) => p.price_usd));
  const planFor = (feature: string | null) => {
    if (!feature) return null;
    const p = data.plans.find((x) => (feature === "export_level" ? x.features.export_level === "completa" : x.features[feature] === true));
    return p?.name ?? null;
  };
  // El titular entra frase por frase (cada una sube detrás de una máscara).
  const titleLines = t.hero.title.split(/(?<=\.)\s+/);

  return (
    <div className="bg-background">
      {process.env.NODE_ENV !== "production" && !SALES_NUMBER && (
        <p className="bg-warning/30 px-4 py-2 text-center text-xs">
          Falta el número de WhatsApp de ventas: define NEXT_PUBLIC_SALES_WHATSAPP (solo visible en desarrollo).
        </p>
      )}

      {/* Encabezado en verde bosque con la versión horizontal en negativo */}
      <header className="az-header dark-band sticky top-0 z-30 border-b border-champana/15 bg-bosque">
        <div className="az-header-content mx-auto flex h-[4.25rem] max-w-6xl items-center gap-4 px-4 sm:gap-8 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 min-w-0 items-center rounded-sm text-[1.05rem] min-[375px]:text-[1.15rem] sm:text-[1.3rem]">
            <LogoHorizontal tone="negative" />
          </Link>
          <nav aria-label="Principal" className="hidden gap-6 text-sm text-crema/75 md:flex">
            <a href="#demo" className={cn(navLink, "hover:text-crema")}>{t.nav.demo}</a>
            <a href="#estilos" className={cn(navLink, "hover:text-crema")}>{t.nav.styles}</a>
            <a href="#paquetes" className={cn(navLink, "hover:text-crema")}>{t.nav.plans}</a>
            <a href="#preguntas" className={cn(navLink, "hover:text-crema")}>{t.nav.faq}</a>
          </nav>
          <div className="ml-auto flex items-center gap-5">
            <Link href="/login" className={cn("hidden text-sm text-crema/75 hover:text-crema sm:inline", navLink)}>
              {getMessages().common.signIn}
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center rounded-sm bg-champana px-3 text-sm min-[375px]:px-4 whitespace-nowrap text-bosque transition-colors hover:bg-crema active:bg-crema"
            >
              {t.nav.cta}
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: verde bosque liso y la A caligráfica detrás del titular, como la portada del manual */}
        <section className="relative isolate overflow-hidden bg-bosque text-crema">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-10 pb-20 sm:gap-16 sm:px-6 sm:pt-14 sm:pb-24 lg:grid-cols-[1.15fr_1fr] lg:pt-14 lg:pb-28">
            <div className="dark-band relative space-y-7 bg-transparent sm:space-y-8">
              {/* Monograma como firma (manual, «En digital»): el laurel crece desde la flor y la A se dibuja con pluma. */}
              <span aria-hidden className="relative -mb-3 -ml-2 inline-grid size-[5.5rem] place-items-center sm:size-24">
                <Laurel className="az-laurel-load absolute inset-0 size-full" />
                <ScriptA pen="load" className="relative -mt-[8%] ml-[3%] w-[58%] text-crema" />
              </span>
              <h1 className="font-heading text-[clamp(2.6rem,7.2vw,4.4rem)] leading-[1.02] tracking-[-0.01em]">
                {titleLines.map((line, i) => (
                  <span key={line} className="lp-line">
                    <span className={i === 1 ? "text-champana italic" : undefined} style={{ ["--i" as string]: i }}>
                      {line}
                    </span>
                    {/* espacio para que el nombre accesible no junte las frases */}
                    {i < titleLines.length - 1 && " "}
                  </span>
                ))}
              </h1>
              <div aria-hidden className="flex w-44 items-center gap-3 text-oro">
                <span className="az-rule-l h-px flex-1 bg-current" />
                <Flower className="az-bloom size-[1.05rem]" />
                <span className="az-rule-r h-px flex-1 bg-current" />
              </div>
              <p className="lp-enter max-w-xl text-[1.0625rem] leading-relaxed text-crema/85 sm:text-lg" style={{ ["--i" as string]: 0 }}>
                {t.hero.lead}
              </p>
              <div id="hero-cta" className="lp-enter flex flex-col gap-3 sm:flex-row" style={{ ["--i" as string]: 1 }}>
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(btn, "bg-champana text-bosque shadow-[0_18px_36px_-20px_rgb(0_0_0/0.6)] hover:bg-crema")}
                >
                  {t.hero.cta}
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </a>
                <a href="#paquetes" className={cn(btn, "border border-champana/35 text-crema hover:border-champana hover:bg-crema/5")}>
                  {t.hero.secondary(`US$${minPrice}`)}
                </a>
              </div>
              <div className="lp-enter space-y-4" style={{ ["--i" as string]: 2 }}>
                <p className="max-w-xl text-sm text-crema/75">{t.hero.note}</p>
                <ul className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-y-2">
                  {t.hero.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2.5 border-champana/30 sm:px-4 sm:first:pl-0 sm:not-last:border-r">
                      <Check className="size-4 shrink-0 text-champana sm:hidden" aria-hidden />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <HeroPhone />
          </div>
        </section>

        {/* Problema */}
        <section className="az-paper py-16 sm:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:gap-14 sm:px-6 lg:grid-cols-[1fr_1.05fr]">
            <div className="space-y-8">
              <InView>
                <h2 className="az-write font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05]">
                  <span className="block">{t.problem.title}</span> <span className="block text-gold-text italic">{t.problem.titleAccent}</span>
                </h2>
              </InView>
              <ul className="divide-y border-y text-[1.0625rem] sm:text-lg">
                {t.problem.points.map((p) => (
                  <li key={p} className="flex gap-4 py-4">
                    <X className="mt-1 size-5 shrink-0 text-salvia" strokeWidth={1.5} aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <InView className="grid gap-4 sm:grid-cols-[1fr_0.9fr]">
              <div className="rounded-md border bg-card p-5 shadow-[0_24px_48px_-36px_rgb(31_39_28/0.45)]">
                <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="nums grid size-6 place-items-center rounded-full bg-[#1A7F45] text-xs font-medium text-white">12</span>
                  {t.problem.unread}
                </p>
                <ul className="space-y-2">
                  {t.problem.chats.map((c, i) => (
                    <li key={c.from} className="lp-chat w-fit max-w-full rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2 text-sm" style={{ ["--i" as string]: i }}>
                      <span className="block text-xs font-medium text-gold-text">{c.from}</span>
                      {c.text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="relative isolate flex flex-col justify-center overflow-hidden rounded-md bg-bosque p-6 text-crema">
                <div aria-hidden className="az-pattern absolute inset-0 -z-10 opacity-[0.14]" />
                <p className="nums font-heading text-3xl leading-tight">
                  <CountUp to={t.problem.afterCount} className="text-6xl text-champana" /> {t.problem.afterTitle}
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-crema/15">
                  <div className="lp-bar h-full w-[65%] rounded-full bg-oro" />
                </div>
                <p className="mt-4 text-sm text-crema/80">{t.problem.afterBody}</p>
              </div>
            </InView>
          </div>
        </section>

        {/* Calculadora */}
        <section className="border-t bg-card py-16 sm:py-24">
          <div className="mx-auto max-w-5xl space-y-10 px-4 sm:space-y-12 sm:px-6">
            <SectionTitle title={t.calculator.title} ornament />
            <Calculator />
          </div>
        </section>

        {/* Demo interactiva */}
        <section id="demo" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-14 sm:px-6">
            <SectionTitle title={t.demo.title} accent={t.demo.titleAccent} lead={t.demo.lead} />
            <DemoShowcase templates={data.templates} />
          </div>
        </section>

        {/* Beneficios */}
        <section className="border-y bg-card py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-14 sm:px-6">
            <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
              <SectionTitle title={t.benefits.title} accent={t.benefits.titleAccent} align="left" />
              <div>
                <p className="text-xs font-medium tracking-[0.22em] text-gold-text uppercase">{t.benefits.always}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {t.benefits.alwaysList.map((x) => (
                    <li key={x} className="rounded-sm border border-gold/45 bg-background px-3 py-1 text-sm">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <ul className="grid gap-x-12 sm:grid-cols-2">
              {t.benefits.items.map((b) => {
                const from = planFor(b.feature);
                return (
                  <li key={b.title} className="border-t py-6 sm:py-7">
                    <div>
                      <h3 className="font-heading text-[1.4rem] leading-snug sm:text-2xl">{b.title}</h3>
                      <p className="mt-2 text-muted-foreground">{b.body}</p>
                      {from && <p className="mt-3 text-sm text-gold-text">{t.benefits.from(from)}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Estilos */}
        <section id="estilos" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-14 sm:px-6">
            <SectionTitle title={t.styles.title} accent={t.styles.titleAccent} lead={t.styles.lead} />
            {/* En el celular, carrusel deslizable: seis tarjetas apiladas eran casi tres pantallas de scroll. */}
            <ul
              aria-label={t.nav.styles}
              className="lp-snap -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3"
            >
              {data.templates.map((tp) => (
                <li key={tp.code} className="group relative w-[min(19rem,80vw)] min-w-0 shrink-0 snap-start sm:w-auto">
                  <div className="relative h-72 overflow-hidden rounded-md border bg-muted p-1.5 sm:h-80 shadow-[0_24px_48px_-34px_rgb(31_39_28/0.5)] transition-shadow duration-500 group-hover:shadow-[0_34px_60px_-34px_rgb(31_39_28/0.6)]">
                    <div className="@container h-full overflow-hidden rounded-sm">
                      <div className="h-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-6">
                        {/* La portada se pinta a un ancho de celular y se reduce para llenar justo la tarjeta. */}
                        <LazyFrame
                          title={`Estilo ${tp.name}`}
                          src={`/muestra/${tp.code}/portada`}
                          decorative
                          className="pointer-events-none h-[780px] w-[calc(100cqw/0.92)] max-w-none origin-top-left scale-[0.92]"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start justify-between gap-3 px-1 pt-4">
                    <div className="min-w-0">
                      <h3 className="font-heading text-2xl">{tp.name}</h3>
                      <p className="text-sm text-muted-foreground">{tp.description}</p>
                    </div>
                    <a
                      href={`/muestra/${tp.code}`}
                      target="_blank"
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm underline decoration-gold underline-offset-4 after:absolute after:inset-0 after:rounded-md hover:decoration-2"
                    >
                      {t.styles.see}
                      <ArrowUpRight className="size-4" aria-hidden />
                      <span className="sr-only">: {tp.name}</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Cómo funciona: cada paso, enmarcado en el laurel */}
        <section className="border-y bg-card py-16 sm:py-24">
          <div className="mx-auto max-w-5xl space-y-10 px-4 sm:space-y-14 sm:px-6">
            <SectionTitle title={t.how.title} />
            <InView as="ol" className="relative grid gap-10 md:grid-cols-3 md:gap-8">
              <span aria-hidden className="lp-rule absolute top-10 left-10 hidden h-px w-[calc(100%-5rem)] bg-gold/50 md:block" />
              <span aria-hidden className="lp-rule absolute top-10 left-10 h-[calc(100%-5rem)] w-px origin-top bg-gold/50 md:hidden" />
              {t.how.steps.map((s, i) => (
                <li key={s.title} className="lp-step relative grid grid-cols-[auto_1fr] gap-x-5 md:block" style={{ ["--i" as string]: i }}>
                  <span className="nums relative grid size-20 place-items-center rounded-full bg-card font-heading text-3xl text-bosque">
                    <Laurel className="az-laurel-sweep absolute inset-0 size-full" flower={false} />
                    <span className="relative -mt-1">{i + 1}</span>
                  </span>
                  <div>
                    <h3 className="mt-3 font-heading text-2xl md:mt-6">{s.title}</h3>
                    <p className="mt-2 text-muted-foreground">{s.body}</p>
                  </div>
                </li>
              ))}
            </InView>
          </div>
        </section>

        {/* Precios */}
        <section id="paquetes" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-12 sm:px-6">
            <SectionTitle title={t.pricing.title} lead={t.pricing.lead} ornament />
            <Pricing plans={data.plans} addons={data.addons} countries={data.countries} />
          </div>
        </section>

        {/* Compromiso */}
        <section className="border-t bg-card py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-14 sm:px-6">
            <SectionTitle title={t.guarantee.title} />
            <ul className="grid gap-y-8 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-4 lg:divide-x">
              {t.guarantee.items.map((g, i) => {
                const Icon = GUARANTEE_ICONS[i] ?? ShieldCheck;
                return (
                  <li key={g.title} className="grid grid-cols-[auto_1fr] gap-x-4 sm:block sm:px-6 sm:text-center">
                    <Icon className="mt-1 size-7 text-oro sm:mx-auto sm:mt-0" strokeWidth={1.25} aria-hidden />
                    <div>
                      <h3 className="font-heading text-2xl sm:mt-4">{g.title}</h3>
                      <p className="mt-1.5 text-muted-foreground sm:mt-2">{g.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Testimonios (solo reales) */}
        {testimonials.length > 0 && (
          <section className="border-t py-16 sm:py-24">
            <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-12 sm:px-6">
              <SectionTitle title={t.testimonials.title} />
              <ul className="grid gap-10 md:grid-cols-3">
                {testimonials.map((x) => (
                  <li key={x.names}>
                    <blockquote className="font-heading text-2xl leading-snug">“{x.text}”</blockquote>
                    <p className="mt-4 text-sm text-muted-foreground">
                      {x.names} · {x.city} {flag(x.country)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Preguntas */}
        <section id="preguntas" className="scroll-mt-24 border-t py-16 sm:py-24">
          <div className="mx-auto max-w-3xl space-y-10 px-4 sm:space-y-12 sm:px-6">
            <SectionTitle title={t.faq.title} />
            <div className="divide-y border-y">
              {t.faq.items.map((f) => (
                <details key={f.q} className="lp-faq group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base transition-colors hover:text-gold-text sm:py-5 sm:text-lg [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-gold/50 text-gold-text transition-[transform,background-color] duration-300 group-open:rotate-45 group-open:bg-gold/15">
                      <Plus className="size-4" />
                    </span>
                  </summary>
                  <p className="max-w-[65ch] pb-6 text-muted-foreground sm:pr-12">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ¿Cuándo es tu boda? Abre el cierre en verde bosque, que continúa en el pie */}
        <section className="dark-band relative isolate overflow-hidden bg-bosque pt-16 pb-16 sm:pt-24 sm:pb-20">
          <div aria-hidden className="az-pattern absolute inset-0 -z-10 opacity-[0.12]" />
          <div className="relative mx-auto max-w-4xl space-y-10 px-4 sm:px-6">
            <InView className="mx-auto max-w-3xl text-center">
              <h2 className="az-write font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05]">{t.date.title}</h2>
              <p className="mt-4 text-base text-muted-foreground sm:mt-5 sm:text-lg">{t.date.lead}</p>
            </InView>
            <WeddingDateTool />
          </div>
        </section>
      </main>

      {/* Pie: logo principal en negativo y la frase de marca */}
      <footer className="dark-band bg-bosque pb-[calc(env(safe-area-inset-bottom)+6rem)] text-crema sm:pb-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center border-t border-champana/15 pt-16 pb-12 text-center sm:pt-24 sm:pb-16">
            <InView className="inline-flex" margin="0px 0px -10% 0px">
              <Logo tone="negative" draw className="text-[clamp(2.4rem,7vw,4.25rem)]" />
            </InView>
            <p className="mt-10 max-w-xl font-heading sm:mt-14 text-[clamp(1.6rem,3.6vw,2.25rem)] leading-snug text-champana italic">{brandMsg.phrase}</p>
            <p className="mt-4 max-w-sm text-sm text-crema/75">{t.footer.tagline}</p>
          </div>
          <div className="flex flex-col gap-6 border-t border-champana/15 pt-8 text-sm text-crema/75 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 {brand}</p>
            <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 *:inline-flex *:min-h-11 *:items-center sm:gap-y-1 sm:*:min-h-0">
              <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(navLink, "hover:text-crema")}>
                {t.footer.whatsapp}
              </a>
              <a href="#paquetes" className={cn(navLink, "hover:text-crema")}>{t.nav.plans}</a>
              <a href="#preguntas" className={cn(navLink, "hover:text-crema")}>{t.nav.faq}</a>
              <Link href="/privacidad" className={cn(navLink, "hover:text-crema")}>{t.footer.privacy}</Link>
              <Link href="/terminos" className={cn(navLink, "hover:text-crema")}>{t.footer.terms}</Link>
            </nav>
          </div>
        </div>
      </footer>

      <FloatingWhatsApp />
      <SmoothAnchors />
    </div>
  );
}
