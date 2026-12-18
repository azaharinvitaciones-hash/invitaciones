import type { ReactNode } from "react";
import Link from "next/link";
import { LogoHorizontal, Filete } from "@/components/shared/brand";
import { company, contactWhatsApp, hasWhatsApp } from "./company";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Diseño común de las páginas legales: logo, título, índice, secciones numeradas y contacto. */
export function LegalPage({
  title,
  intro,
  sections,
  other,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  other: { href: "/privacidad" | "/terminos"; label: string };
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 pt-10 pb-20 sm:pt-14">
      <Link href="/" className="inline-flex min-h-11 items-center rounded-sm text-[1.3rem]" aria-label={`${company.brand}, ir al inicio`}>
        <LogoHorizontal />
      </Link>

      <header className="mt-12 sm:mt-16">
        <h1 className="font-heading text-[clamp(2.4rem,7vw,3.4rem)] leading-tight font-medium text-bosque">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Última actualización: {company.lastUpdated}</p>
        <Filete className="mt-8 w-40 text-oro" />
        <div className="mt-8 space-y-4 text-[1.05rem] leading-relaxed text-foreground/85">{intro}</div>
      </header>

      <nav aria-label="Contenido" className="mt-12 rounded-2xl border bg-card p-5 sm:p-6">
        <p className="font-heading text-xl font-medium text-bosque">Contenido</p>
        <ol className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-9 items-center gap-2 rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                <span className="w-5 text-right tabular-nums text-gold-text">{i + 1}.</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-14 space-y-12">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`} className="scroll-mt-8">
            <h2 id={`${s.id}-t`} className="font-heading text-[1.7rem] leading-snug font-medium text-bosque">
              <span className="mr-2 text-gold-text">{i + 1}.</span>
              {s.title}
            </h2>
            <div className="legal-body mt-4 space-y-4 leading-relaxed text-foreground/80 [&_li]:pl-1 [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_a]:underline [&_a]:underline-offset-4">
              {s.body}
            </div>
          </section>
        ))}
      </div>

      <footer className="mt-20 flex flex-col gap-4 border-t pt-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          © 2026 {company.legalName ?? company.brand}
        </p>
        <nav aria-label="Páginas legales" className="flex flex-wrap gap-x-6 *:inline-flex *:min-h-11 *:items-center">
          <Link href="/" className="hover:text-foreground">Inicio</Link>
          <Link href={other.href} className="hover:text-foreground">{other.label}</Link>
          {hasWhatsApp && (
            <a href={contactWhatsApp()} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
              WhatsApp
            </a>
          )}
        </nav>
      </footer>
    </main>
  );
}

/** Bloque de identificación y canales de contacto (solo muestra los datos completados). */
export function ContactBlock() {
  const rows: [string, ReactNode][] = [];
  rows.push(["Marca", company.brand]);
  if (company.legalName) rows.push(["Responsable", company.legalName]);
  if (company.taxId) rows.push(["Identificación", company.taxId]);
  if (company.address) rows.push(["Domicilio", company.address]);
  if (company.email) rows.push(["Correo", <a key="e" href={`mailto:${company.email}`}>{company.email}</a>]);
  if (hasWhatsApp)
    rows.push([
      "WhatsApp",
      <a key="w" href={contactWhatsApp()} target="_blank" rel="noopener noreferrer">
        Escríbenos por WhatsApp
      </a>,
    ]);
  const missing = !company.legalName || !company.email;
  return (
    <>
    {missing && process.env.NODE_ENV !== "production" && (
      <p role="note" className="rounded-lg bg-warning/20 p-3 text-sm text-foreground">
        Solo en desarrollo: faltan datos del responsable (nombre legal y correo). Complétalos en src/legal/company.ts antes de lanzar.
      </p>
    )}
    <dl className="grid gap-x-6 gap-y-2 rounded-2xl border bg-card p-5 text-sm sm:grid-cols-[auto_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-medium text-foreground">{k}</dt>
          <dd className="text-muted-foreground">{v}</dd>
        </div>
      ))}
    </dl>
    </>
  );
}
