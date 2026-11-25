import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n";
import { landing as t } from "@/landing/copy";
import { loadLandingData } from "@/landing/data";
import { salesLink, SALES_NUMBER } from "@/landing/whatsapp";
import { flag, testimonials } from "@/landing/testimonials";
import { Calculator, DemoShowcase, FloatingWhatsApp, Pricing, WeddingDateTool } from "@/landing/interactive";
import { LazyFrame } from "@/landing/lazy-frame";

const brand = getMessages().brand.name;

export const metadata: Metadata = {
  title: { absolute: `${brand} · Invitaciones digitales de boda con confirmaciones por WhatsApp` },
  description: t.hero.lead,
  robots: { index: true, follow: true },
  openGraph: { title: t.hero.title, description: t.hero.lead, type: "website", locale: "es_419" },
};

const wa = salesLink(t.whatsappMessage);

function SectionTitle({ title, accent, lead, id }: { title: string; accent?: string; lead?: string; id?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <h2 id={id} className="font-heading text-4xl leading-tight text-balance sm:text-5xl">
        {title} {accent && <span className="text-gold-text italic">{accent}</span>}
      </h2>
      {lead && <p className="mt-4 text-lg text-pretty text-muted-foreground">{lead}</p>}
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
          ? "inline-flex min-h-14 items-center justify-center rounded-full bg-primary px-8 text-base text-primary-foreground transition-transform hover:-translate-y-0.5"
          : "inline-flex min-h-14 items-center justify-center rounded-full border border-primary/30 px-8 text-base hover:border-primary"
      }
    >
      {children}
    </a>
  );
}

/** Landing comercial (fase 7). Estructura: docs/landing-referencia.md. */
export default async function LandingPage() {
  const data = await loadLandingData();
  const minPrice = Math.min(...data.plans.map((p) => p.price_usd));
  const planFor = (feature: string | null) => {
    if (!feature) return null;
    const p = data.plans.find((x) => (feature === "export_level" ? x.features.export_level === "completa" : x.features[feature] === true));
    return p?.name ?? null;
  };

  return (
    <div className="bg-background">
      {process.env.NODE_ENV !== "production" && !SALES_NUMBER && (
        <p className="bg-warning/30 px-4 py-2 text-center text-xs">
          Falta el número de WhatsApp de ventas: define NEXT_PUBLIC_SALES_WHATSAPP (solo visible en desarrollo).
        </p>
      )}

      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="font-heading text-2xl">
            {brand}
          </Link>
          <nav aria-label="Principal" className="hidden gap-5 text-sm text-muted-foreground md:flex">
            <a href="#demo">{t.nav.demo}</a>
            <a href="#estilos">{t.nav.styles}</a>
            <a href="#paquetes">{t.nav.plans}</a>
            <a href="#preguntas">{t.nav.faq}</a>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/login" className="hidden text-sm text-muted-foreground sm:inline">
              {getMessages().common.signIn}
            </Link>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm text-primary-foreground">
              {t.nav.cta}
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="inv-paper absolute inset-0 opacity-60" style={{ ["--inv-bg" as string]: "transparent" }} aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
            <div className="space-y-6">
              <p className="text-xs tracking-[0.35em] text-muted-foreground uppercase">{t.hero.kicker}</p>
              <h1 className="font-heading text-5xl leading-[1.05] text-balance sm:text-6xl">{t.hero.title}</h1>
              <p className="max-w-xl text-lg text-pretty text-muted-foreground">{t.hero.lead}</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <CtaButton>{t.hero.cta}</CtaButton>
                <CtaButton href="#paquetes" variant="outline">
                  {t.hero.secondary(`US$${minPrice}`)}
                </CtaButton>
              </div>
              <p className="text-sm text-muted-foreground">{t.hero.note}</p>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {t.hero.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <span aria-hidden className="text-gold">
                      ✓
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mx-auto w-[300px]">
              <div className="overflow-hidden rounded-[2.5rem] border-[9px] border-neutral-900 bg-white shadow-2xl">
                <LazyFrame title="Invitación de muestra" src="/muestra/sobre-marfil" className="h-[580px] w-full" />
              </div>
            </div>
          </div>
        </section>

        {/* Problema */}
        <section className="bg-card/60 py-20">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div className="space-y-6">
              <h2 className="font-heading text-4xl leading-tight sm:text-5xl">
                {t.problem.title} <span className="text-gold-text italic">{t.problem.titleAccent}</span>
              </h2>
              <ul className="space-y-3 text-lg">
                {t.problem.points.map((p) => (
                  <li key={p} className="flex gap-3">
                    <span aria-hidden className="text-destructive">
                      ✕
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border bg-background p-5">
                <p className="mb-3 text-sm text-muted-foreground">
                  <strong className="text-foreground">12</strong> {t.problem.unread}
                </p>
                <ul className="space-y-2">
                  {t.problem.chats.map((c) => (
                    <li key={c.from} className="rounded-2xl bg-muted px-3 py-2 text-sm">
                      <span className="block text-xs font-medium">{c.from}</span>
                      {c.text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col justify-center rounded-3xl border border-gold/50 bg-background p-5">
                <p className="text-xs tracking-[0.3em] text-muted-foreground uppercase">{t.problem.after}</p>
                <p className="mt-3 font-heading text-3xl leading-tight">{t.problem.afterTitle}</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-[65%] rounded-full bg-gold" />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{t.problem.afterBody}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Calculadora */}
        <section className="py-20">
          <div className="mx-auto max-w-5xl space-y-10 px-4 sm:px-6">
            <SectionTitle title={t.calculator.title} />
            <Calculator />
          </div>
        </section>

        {/* Demo interactiva */}
        <section id="demo" className="scroll-mt-16 bg-card/60 py-20">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.demo.title} accent={t.demo.titleAccent} lead={t.demo.lead} />
            <DemoShowcase templates={data.templates} />
          </div>
        </section>

        {/* Beneficios */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.benefits.title} accent={t.benefits.titleAccent} />
            <div className="rounded-3xl border bg-card p-6">
              <p className="text-sm font-medium">{t.benefits.always}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {t.benefits.alwaysList.map((x) => (
                  <li key={x} className="rounded-full bg-muted px-3 py-1 text-sm">
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.benefits.items.map((b) => {
                const from = planFor(b.feature);
                return (
                  <article key={b.title} className="flex flex-col rounded-3xl border bg-card p-6">
                    <h3 className="font-heading text-2xl leading-snug">{b.title}</h3>
                    <p className="mt-2 flex-1 text-sm text-muted-foreground">{b.body}</p>
                    {from && <p className="mt-4 text-xs tracking-wide text-gold-text uppercase">{t.benefits.from(from)}</p>}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Estilos */}
        <section id="estilos" className="scroll-mt-16 bg-card/60 py-20">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.styles.title} accent={t.styles.titleAccent} lead={t.styles.lead} />
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.templates.map((tp) => (
                <li key={tp.code} className="overflow-hidden rounded-3xl border bg-background">
                  <div className="relative h-72 overflow-hidden bg-muted">
                    <LazyFrame
                      title={`Estilo ${tp.name}`}
                      src={`/muestra/${tp.code}/portada`}
                      decorative
                      className="pointer-events-none h-[780px] w-[390px] origin-top-left scale-[0.92]"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-3 p-5">
                    <div>
                      <h3 className="font-heading text-2xl">{tp.name}</h3>
                      <p className="text-sm text-muted-foreground">{tp.description}</p>
                    </div>
                    <a href={`/muestra/${tp.code}`} target="_blank" className="shrink-0 text-sm underline underline-offset-4">
                      {t.styles.see}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Cómo funciona */}
        <section className="py-20">
          <div className="mx-auto max-w-5xl space-y-12 px-4 sm:px-6">
            <SectionTitle title={t.how.title} />
            <ol className="grid gap-5 md:grid-cols-3">
              {t.how.steps.map((s, i) => (
                <li key={s.title} className="rounded-3xl border bg-card p-6">
                  <span className="font-heading text-5xl text-gold-text">{i + 1}</span>
                  <h3 className="mt-2 font-heading text-2xl">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Precios */}
        <section id="paquetes" className="scroll-mt-16 bg-card/60 py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <SectionTitle title={t.pricing.title} lead={t.pricing.lead} />
            <Pricing plans={data.plans} addons={data.addons} countries={data.countries} />
          </div>
        </section>

        {/* Compromiso */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <SectionTitle title={t.guarantee.title} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.guarantee.items.map((g) => (
                <div key={g.title} className="rounded-3xl border bg-card p-6">
                  <h3 className="font-heading text-2xl">{g.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{g.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonios (solo reales) */}
        {testimonials.length > 0 && (
          <section className="bg-card/60 py-20">
            <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
              <SectionTitle title={t.testimonials.title} />
              <ul className="grid gap-4 md:grid-cols-3">
                {testimonials.map((x) => (
                  <li key={x.names} className="rounded-3xl border bg-background p-6">
                    <p className="font-heading text-xl leading-snug">“{x.text}”</p>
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
        <section id="preguntas" className="scroll-mt-16 py-20">
          <div className="mx-auto max-w-3xl space-y-10 px-4 sm:px-6">
            <SectionTitle title={t.faq.title} />
            <div className="divide-y border-y">
              {t.faq.items.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg">
                    {f.q}
                    <span aria-hidden className="text-2xl text-gold transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ¿Cuándo es tu boda? */}
        <section className="bg-card/60 py-20">
          <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6">
            <SectionTitle title={t.date.title} lead={t.date.lead} />
            <WeddingDateTool />
          </div>
        </section>
      </main>

      <footer className="border-t py-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <p className="font-heading text-2xl">{brand}</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t.footer.tagline}</p>
          </div>
          <nav aria-label="Pie de página" className="flex flex-wrap gap-5 text-sm text-muted-foreground">
            <a href={wa} target="_blank" rel="noopener noreferrer">
              {t.footer.whatsapp}
            </a>
            <a href="#paquetes">{t.nav.plans}</a>
            <a href="#preguntas">{t.nav.faq}</a>
            <Link href="/privacidad">{t.footer.privacy}</Link>
            <Link href="/terminos">{t.footer.terms}</Link>
          </nav>
        </div>
        <p className="mt-8 text-center text-xs text-muted-foreground">
          © {2026} {brand}
        </p>
      </footer>

      <FloatingWhatsApp />
    </div>
  );
}
