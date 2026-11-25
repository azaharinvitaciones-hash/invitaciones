import type { Metadata } from "next";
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
import { InView } from "@/components/shared/in-view";

const brand = getMessages().brand.name;

export const metadata: Metadata = {
  title: { absolute: `${brand} · Invitaciones digitales de boda con confirmaciones por WhatsApp` },
  description: t.hero.lead,
  robots: { index: true, follow: true },
  openGraph: { title: t.hero.title, description: t.hero.lead, type: "website", locale: "es_419" },
};

const wa = salesLink(t.whatsappMessage);

function SectionTitle({ title, accent, lead, id, align = "center" }: { title: string; accent?: string; lead?: string; id?: string; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <h2 id={id} className="font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05]">
        {title} {accent && <span className="text-gold-text italic">{accent}</span>}
      </h2>
      {lead && <p className="mt-5 text-lg text-muted-foreground">{lead}</p>}
    </div>
  );
}

function CtaButton({ children, href = wa, variant = "solid" }: { children: React.ReactNode; href?: string; variant?: "solid" | "outline" }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={
        variant === "solid"
          ? "group inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary px-8 text-base text-primary-foreground transition-colors duration-200 hover:bg-primary/90"
          : "inline-flex min-h-14 items-center justify-center rounded-full border border-primary/30 px-8 text-base transition-colors duration-200 hover:border-primary hover:bg-card"
      }
    >
      {children}
      {variant === "solid" && <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />}
    </a>
  );
}

const navLink = "relative py-2 transition-colors hover:text-foreground after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-gold after:transition-transform after:duration-300 hover:after:scale-x-100";

const GUARANTEE_ICONS = [Clock, PenLine, ShieldCheck, ReceiptText];

/** Landing comercial (fase 7). Estructura: docs/landing-referencia.md. */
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

      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/" className="font-heading text-2xl font-medium tracking-wide">
            {brand}
          </Link>
          <nav aria-label="Principal" className="hidden gap-6 text-sm text-muted-foreground md:flex">
            <a href="#demo" className={navLink}>{t.nav.demo}</a>
            <a href="#estilos" className={navLink}>{t.nav.styles}</a>
            <a href="#paquetes" className={navLink}>{t.nav.plans}</a>
            <a href="#preguntas" className={navLink}>{t.nav.faq}</a>
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <Link href="/login" className={`hidden text-sm text-muted-foreground sm:inline ${navLink}`}>
              {getMessages().common.signIn}
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {t.nav.cta}
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="inv-paper absolute inset-0 opacity-60" style={{ ["--inv-bg" as string]: "transparent" }} aria-hidden />
          <div
            aria-hidden
            className="absolute top-1/2 right-[-10%] size-[44rem] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--gold)_22%,transparent),transparent)] max-lg:top-auto max-lg:right-1/2 max-lg:bottom-[-20rem] max-lg:translate-x-1/2"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
            <div className="space-y-7">
              <h1 className="font-heading text-[clamp(2.6rem,7.2vw,4.25rem)] leading-[1.02] tracking-[-0.01em]">
                {titleLines.map((line, i) => (
                  <span key={line} className="lp-line">
                    <span className={i === 1 ? "text-gold-text italic" : undefined} style={{ ["--i" as string]: i }}>
                      {line}
                    </span>
                    {/* espacio para que el nombre accesible no junte las frases */}
                    {i < titleLines.length - 1 && " "}
                  </span>
                ))}
              </h1>
              <p className="lp-enter max-w-xl text-lg text-muted-foreground" style={{ ["--i" as string]: 0 }}>
                {t.hero.lead}
              </p>
              <div id="hero-cta" className="lp-enter flex flex-col gap-3 sm:flex-row" style={{ ["--i" as string]: 1 }}>
                <CtaButton>{t.hero.cta}</CtaButton>
                <CtaButton href="#paquetes" variant="outline">
                  {t.hero.secondary(`US$${minPrice}`)}
                </CtaButton>
              </div>
              <div className="lp-enter space-y-4" style={{ ["--i" as string]: 2 }}>
                <p className="text-sm text-muted-foreground">{t.hero.note}</p>
                <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {t.hero.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <Check className="size-4 text-gold-text" aria-hidden />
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
        <section className="border-y bg-card/60 py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1fr_1.05fr]">
            <div className="space-y-8">
              <h2 className="font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05]">
                {t.problem.title} <span className="text-gold-text italic">{t.problem.titleAccent}</span>
              </h2>
              <ul className="divide-y border-y text-lg">
                {t.problem.points.map((p) => (
                  <li key={p} className="flex gap-4 py-4">
                    <X className="mt-1 size-5 shrink-0 text-destructive" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <InView className="grid gap-4 sm:grid-cols-[1fr_0.9fr]">
              <div className="rounded-3xl border bg-background p-5">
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
              <div className="flex flex-col justify-center rounded-3xl bg-primary p-6 text-primary-foreground">
                <p className="text-sm text-primary-foreground/70">{t.problem.after}</p>
                <p className="nums mt-3 font-heading text-3xl leading-tight">
                  <CountUp to={t.problem.afterCount} className="text-5xl text-gold" /> {t.problem.afterTitle}
                </p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-primary-foreground/15">
                  <div className="lp-bar h-full w-[65%] rounded-full bg-gold" />
                </div>
                <p className="mt-4 text-sm text-primary-foreground/75">{t.problem.afterBody}</p>
              </div>
            </InView>
          </div>
        </section>

        {/* Calculadora */}
        <section className="py-24">
          <div className="mx-auto max-w-5xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.calculator.title} />
            <Calculator />
          </div>
        </section>

        {/* Demo interactiva */}
        <section id="demo" className="scroll-mt-16 border-y bg-card/60 py-24">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            <SectionTitle title={t.demo.title} accent={t.demo.titleAccent} lead={t.demo.lead} />
            <DemoShowcase templates={data.templates} />
          </div>
        </section>

        {/* Beneficios */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
              <SectionTitle title={t.benefits.title} accent={t.benefits.titleAccent} align="left" />
              <div>
                <p className="text-sm font-medium">{t.benefits.always}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {t.benefits.alwaysList.map((x) => (
                    <li key={x} className="rounded-full border border-gold/40 px-3 py-1 text-sm">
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
                  <li key={b.title} className="group grid grid-cols-[auto_1fr] gap-x-4 border-t py-7">
                    <Check className="mt-1.5 size-5 text-gold-text transition-transform duration-300 group-hover:scale-110" aria-hidden />
                    <div>
                      <h3 className="font-heading text-2xl leading-snug">{b.title}</h3>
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
        <section id="estilos" className="scroll-mt-16 border-y bg-card/60 py-24">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            <SectionTitle title={t.styles.title} accent={t.styles.titleAccent} lead={t.styles.lead} />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.templates.map((tp) => (
                <li key={tp.code} className="group relative">
                  <div className="relative h-80 overflow-hidden rounded-3xl border bg-muted shadow-[0_24px_48px_-32px_rgba(60,40,20,0.4)]">
                    <div className="h-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-6">
                      <LazyFrame
                        title={`Estilo ${tp.name}`}
                        src={`/muestra/${tp.code}/portada`}
                        decorative
                        className="pointer-events-none h-[780px] w-[390px] origin-top-left scale-[0.92]"
                      />
                    </div>
                  </div>
                  <div className="flex items-start justify-between gap-3 px-1 pt-4">
                    <div>
                      <h3 className="font-heading text-2xl">{tp.name}</h3>
                      <p className="text-sm text-muted-foreground">{tp.description}</p>
                    </div>
                    <a
                      href={`/muestra/${tp.code}`}
                      target="_blank"
                      className="inline-flex min-h-10 shrink-0 items-center gap-1 text-sm underline decoration-gold underline-offset-4 after:absolute after:inset-0 after:rounded-3xl hover:decoration-2"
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

        {/* Cómo funciona */}
        <section className="py-24">
          <div className="mx-auto max-w-5xl space-y-14 px-4 sm:px-6">
            <SectionTitle title={t.how.title} />
            <InView as="ol" className="relative grid gap-10 md:grid-cols-3 md:gap-8">
              <span aria-hidden className="lp-rule absolute top-7 left-7 hidden h-px w-[calc(100%-3.5rem)] bg-gold/60 md:block" />
              <span aria-hidden className="lp-rule absolute top-7 left-7 h-[calc(100%-3.5rem)] w-px origin-top bg-gold/60 md:hidden" />
              {t.how.steps.map((s, i) => (
                <li key={s.title} className="lp-step relative grid grid-cols-[auto_1fr] gap-x-5 md:block" style={{ ["--i" as string]: i }}>
                  <span className="nums relative grid size-14 place-items-center rounded-full border border-gold bg-background font-heading text-3xl text-gold-text">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="mt-2 font-heading text-2xl md:mt-6">{s.title}</h3>
                    <p className="mt-2 text-muted-foreground">{s.body}</p>
                  </div>
                </li>
              ))}
            </InView>
          </div>
        </section>

        {/* Precios */}
        <section id="paquetes" className="scroll-mt-16 border-y bg-card/60 py-24">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.pricing.title} lead={t.pricing.lead} />
            <Pricing plans={data.plans} addons={data.addons} countries={data.countries} />
          </div>
        </section>

        {/* Compromiso */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            <SectionTitle title={t.guarantee.title} />
            <ul className="grid gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x">
              {t.guarantee.items.map((g, i) => {
                const Icon = GUARANTEE_ICONS[i] ?? ShieldCheck;
                return (
                  <li key={g.title} className="text-center sm:px-6">
                    <Icon className="mx-auto size-7 text-gold-text" strokeWidth={1.4} aria-hidden />
                    <h3 className="mt-4 font-heading text-2xl">{g.title}</h3>
                    <p className="mt-2 text-muted-foreground">{g.body}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Testimonios (solo reales) */}
        {testimonials.length > 0 && (
          <section className="border-y bg-card/60 py-24">
            <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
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
        <section id="preguntas" className="scroll-mt-16 border-t py-24">
          <div className="mx-auto max-w-3xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.faq.title} />
            <div className="divide-y border-y">
              {t.faq.items.map((f) => (
                <details key={f.q} className="lp-faq group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg transition-colors hover:text-gold-text [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-gold/50 text-gold-text transition-[transform,background-color] duration-300 group-open:rotate-45 group-open:bg-gold/15">
                      <Plus className="size-4" />
                    </span>
                  </summary>
                  <p className="max-w-[65ch] pb-6 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ¿Cuándo es tu boda? */}
        <section className="relative overflow-hidden bg-primary py-24 text-primary-foreground">
          <div aria-hidden className="inv-paper absolute inset-0 opacity-30 mix-blend-soft-light" style={{ ["--inv-bg" as string]: "transparent" }} />
          <div className="dark-band relative mx-auto max-w-4xl space-y-10 px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="font-heading text-[clamp(2.25rem,5.5vw,3.5rem)] leading-[1.05]">{t.date.title}</h2>
              <p className="mt-5 text-lg text-muted-foreground">{t.date.lead}</p>
            </div>
            <WeddingDateTool />
          </div>
        </section>
      </main>

      <footer className="py-14">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <p className="font-heading text-3xl">{brand}</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">{t.footer.tagline}</p>
          </div>
          <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <a href={wa} target="_blank" rel="noopener noreferrer" className={navLink}>
              {t.footer.whatsapp}
            </a>
            <a href="#paquetes" className={navLink}>{t.nav.plans}</a>
            <a href="#preguntas" className={navLink}>{t.nav.faq}</a>
            <Link href="/privacidad" className={navLink}>{t.footer.privacy}</Link>
            <Link href="/terminos" className={navLink}>{t.footer.terms}</Link>
          </nav>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t px-4 pt-6 text-xs text-muted-foreground sm:px-6">
          © 2026 {brand}
        </p>
      </footer>

      <FloatingWhatsApp />
    </div>
  );
}
