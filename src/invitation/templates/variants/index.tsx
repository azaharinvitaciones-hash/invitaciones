import type { ReactNode } from "react";
import { getInvitationMessages } from "@/i18n";
import { formatDotDate, formatLongDate, formatShortDate } from "@/invitation/format";
import type { CoverProps, TemplateDefinition } from "../types";
import { MarfilEnvelope } from "../sobre-marfil/envelope";
import { bodoni, caslon, fraunces, marcellus } from "./fonts";

/**
 * Cuatro plantillas adicionales (Noche Dorada, Terracota, Mediterráneo, Editorial).
 * Comparten el sobre con sello (con la paleta de cada una) y las secciones; cambian portada,
 * tipografías, ornamentos y paleta.
 */

const kickerFor = (lang: string, type: "boda" | "quince") =>
  lang === "en" ? (type === "boda" ? "We're getting married" : "My quinceañera") : type === "boda" ? "Nos casamos" : "Mis 15 años";

function Names({ p1, p2, className, amp = "&", ampClass }: { p1: string; p2: string | null; className: string; amp?: string; ampClass?: string }) {
  return (
    <h1 className={className}>
      <span className="block">{p1}</span>
      {p2 && (
        <>
          <span className={ampClass ?? "block text-[0.45em] text-inv-accent-text"}>{amp}</span>
          <span className="block">{p2}</span>
        </>
      )}
    </h1>
  );
}

function Greeting({ greeting, reserved, rsvp }: { greeting: string; reserved: string; rsvp: string }) {
  return (
    <div className="mt-12 space-y-6">
      <div>
        <p className="font-inv-heading text-2xl italic">{greeting}</p>
        <p className="mt-2 text-sm text-inv-muted">{reserved}</p>
      </div>
      <a href="#rsvp" className="inline-flex min-h-12 items-center rounded-full border border-current px-6 text-sm tracking-[0.2em] uppercase">
        {rsvp}
      </a>
    </div>
  );
}

const heading =
  (extra: string, Orn: (p: { className?: string }) => ReactNode) =>
  function SectionHeading({ children, id }: { children: ReactNode; id?: string; kicker?: string }) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 id={id} className={`font-inv-heading text-4xl sm:text-5xl ${extra}`}>
          {children}
        </h2>
        <Orn className="w-32" />
      </div>
    );
  };

// ---------------------------------------------------------------------------
// Noche Dorada: azul noche, oro, estrellas
// ---------------------------------------------------------------------------
function StarOrnament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 16" className={className} aria-hidden>
      <path d="M0 8h66M94 8h66" stroke="var(--inv-accent)" strokeWidth="0.8" />
      <path d="M80 1l2.2 5 5.3.4-4 3.5 1.2 5.1L80 12.3 75.3 15l1.2-5.1-4-3.5 5.3-.4z" fill="var(--inv-accent)" />
    </svg>
  );
}

function NocheCover({ inv, content, greeting, reserved }: CoverProps) {
  const w = inv.wedding;
  const lang = inv.group.language;
  const t = getInvitationMessages(lang);
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden px-6 py-20 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 20% 30%, var(--inv-accent) 50%, transparent 51%), radial-gradient(1px 1px at 70% 20%, var(--inv-accent) 50%, transparent 51%), radial-gradient(1.5px 1.5px at 40% 80%, var(--inv-accent) 50%, transparent 51%), radial-gradient(1px 1px at 85% 65%, var(--inv-accent) 50%, transparent 51%), radial-gradient(1px 1px at 10% 70%, var(--inv-accent) 50%, transparent 51%)",
        }}
      />
      <span aria-hidden className="pointer-events-none absolute inset-5 rounded-[2rem] border border-inv-accent/60" />
      <div className="relative max-w-lg">
        <p className="text-xs tracking-[0.5em] text-inv-accent-text uppercase">{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</p>
        <Names p1={w.partner_1_name} p2={w.partner_2_name} className="mt-8 font-inv-heading text-[clamp(3.2rem,15vw,6rem)] leading-[1.02] italic" />
        <StarOrnament className="mx-auto mt-8 w-40" />
        <p className="mt-6 font-inv-heading text-3xl tracking-[0.2em]">{formatDotDate(w.event_at, w.timezone)}</p>
        <p className="mt-2 text-sm text-inv-muted first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
        {content.hero?.subtitle && <p className="mt-6 text-lg">{content.hero.subtitle}</p>}
        <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Terracota: arco de hacienda con sol
// ---------------------------------------------------------------------------
function SunOrnament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 20" className={className} aria-hidden>
      <path d="M0 14h60M100 14h60" stroke="var(--inv-accent)" strokeWidth="0.8" />
      <path d="M68 14a12 12 0 0 1 24 0" fill="none" stroke="var(--inv-accent)" strokeWidth="1" />
      {[0, 30, 60, 90, 120, 150, 180].map((a) => (
        <line key={a} x1={80 + 14 * Math.cos((a * Math.PI) / 180)} y1={14 - 14 * Math.sin((a * Math.PI) / 180)} x2={80 + 18 * Math.cos((a * Math.PI) / 180)} y2={14 - 18 * Math.sin((a * Math.PI) / 180)} stroke="var(--inv-accent)" strokeWidth="1" />
      ))}
    </svg>
  );
}

function TerracotaCover({ inv, content, greeting, reserved }: CoverProps) {
  const w = inv.wedding;
  const lang = inv.group.language;
  const t = getInvitationMessages(lang);
  return (
    <section className="relative flex min-h-[100svh] items-end justify-center px-5 pt-16 pb-12 text-center">
      <div className="w-full max-w-md overflow-hidden rounded-t-[999px] bg-inv-accent/15 px-6 pt-24 pb-10">
        <SunOrnament className="mx-auto w-48" />
        <p className="mt-6 text-xs tracking-[0.4em] text-inv-accent-text uppercase">{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</p>
        <Names p1={w.partner_1_name} p2={w.partner_2_name} amp="y" className="mt-6 font-inv-heading text-[clamp(3rem,13vw,4.75rem)] leading-[1.05] uppercase tracking-wide" />
        <p className="mt-6 font-inv-heading text-xl">{formatShortDate(w.event_at, w.timezone, lang)}</p>
        {content.hero?.subtitle && <p className="mt-4 text-pretty">{content.hero.subtitle}</p>}
        <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Mediterráneo: azulejos y azul de costa
// ---------------------------------------------------------------------------
function WaveOrnament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 14" className={className} aria-hidden>
      <path d="M2 7c10-8 20 8 30 0s20 8 30 0 20 8 30 0 20 8 30 0 20 8 30 0" fill="none" stroke="var(--inv-accent)" strokeWidth="1.2" />
    </svg>
  );
}

const tile = {
  backgroundImage:
    "linear-gradient(45deg, var(--inv-accent) 25%, transparent 25%), linear-gradient(-45deg, var(--inv-accent) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--inv-accent) 75%), linear-gradient(-45deg, transparent 75%, var(--inv-accent) 75%)",
  backgroundSize: "18px 18px",
  backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0",
};

function MediterraneoCover({ inv, content, greeting, reserved }: CoverProps) {
  const w = inv.wedding;
  const lang = inv.group.language;
  const t = getInvitationMessages(lang);
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center px-5 py-16 text-center">
      <div className="relative w-full max-w-md p-3" style={tile}>
        <div className="bg-inv-paper px-6 py-14">
          <p className="text-xs tracking-[0.4em] text-inv-accent-text uppercase">{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</p>
          <Names p1={w.partner_1_name} p2={w.partner_2_name} className="mt-6 font-inv-heading text-[clamp(3rem,13vw,4.5rem)] leading-[1.05]" />
          <WaveOrnament className="mx-auto mt-6 w-40" />
          <p className="mt-4 font-inv-heading text-2xl tracking-[0.15em]">{formatDotDate(w.event_at, w.timezone)}</p>
          {content.hero?.subtitle && <p className="mt-4 text-pretty text-inv-muted">{content.hero.subtitle}</p>}
          <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Editorial: revista, blanco y negro, tipografía protagonista
// ---------------------------------------------------------------------------
function RuleOrnament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 6" className={className} aria-hidden>
      <rect x="0" y="2" width="160" height="2" fill="var(--inv-ink)" />
    </svg>
  );
}

function EditorialCover({ inv, content, greeting, reserved }: CoverProps) {
  const w = inv.wedding;
  const lang = inv.group.language;
  const t = getInvitationMessages(lang);
  const [d, m, y] = formatDotDate(w.event_at, w.timezone).split(" · ");
  return (
    <section className="relative flex min-h-[100svh] flex-col justify-between px-6 py-12">
      <div className="flex items-baseline justify-between border-b-2 border-inv-ink pb-3 text-xs tracking-[0.3em] uppercase">
        <span>{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</span>
        <span>{y}</span>
      </div>
      <div className="py-10">
        <Names
          p1={w.partner_1_name}
          p2={w.partner_2_name}
          className="font-inv-heading text-[clamp(3.5rem,19vw,8rem)] leading-[0.9] tracking-tight"
          ampClass="block font-inv-heading text-[0.5em] italic text-inv-muted"
        />
        <p className="mt-8 font-inv-heading text-[clamp(4rem,24vw,9rem)] leading-none tabular-nums italic">
          {d}.{m}
        </p>
        <p className="mt-3 text-sm tracking-wide uppercase first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
        {content.hero?.subtitle && <p className="mt-6 max-w-sm text-lg">{content.hero.subtitle}</p>}
      </div>
      <div className="border-t-2 border-inv-ink pt-6">
        <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
      </div>
    </section>
  );
}

const envelope: TemplateDefinition["renderEnvelope"] = (props) => <MarfilEnvelope key="envelope" {...props} />;

export const noche: TemplateDefinition = {
  code: "noche-dorada",
  defaultPalette: "azul-noche",
  palettes: {
    "azul-noche": {
      key: "azul-noche",
      name: "Azul noche",
      bg: "#141B2D",
      paper: "#1B243A",
      ink: "#F3EEE4",
      muted: "#C9C0AE",
      accent: "#C9A45C",
      accentText: "#E2C48A",
      seal: "#C9A45C",
      sealInk: "#141B2D",
      env: "#232D46",
      envFront: "#1E2840",
      envFlap: "#28334E",
    },
  },
  fontClassName: bodoni.variable,
  fontVars: { heading: "var(--font-bodoni)", script: "var(--font-bodoni)", body: "var(--font-sans)" },
  Cover: NocheCover,
  renderEnvelope: envelope,
  Ornament: StarOrnament,
  SectionHeading: heading("italic", StarOrnament),
};

export const terracota: TemplateDefinition = {
  code: "terracota",
  defaultPalette: "terracota",
  palettes: {
    terracota: {
      key: "terracota",
      name: "Terracota",
      bg: "#F6EFE7",
      paper: "#FBF6F0",
      ink: "#3B2A22",
      muted: "#6E5546",
      accent: "#B5643C",
      accentText: "#94502E",
      seal: "#9C4E2B",
      sealInk: "#F6E3D2",
      env: "#EAD9C8",
      envFront: "#F1E4D6",
      envFlap: "#ECDDCD",
    },
  },
  fontClassName: marcellus.variable,
  fontVars: { heading: "var(--font-marcellus)", script: "var(--font-marcellus)", body: "var(--font-sans)" },
  Cover: TerracotaCover,
  renderEnvelope: envelope,
  Ornament: SunOrnament,
  SectionHeading: heading("uppercase tracking-wide", SunOrnament),
};

export const mediterraneo: TemplateDefinition = {
  code: "mediterraneo",
  defaultPalette: "egeo",
  palettes: {
    egeo: {
      key: "egeo",
      name: "Egeo",
      bg: "#F5F8FA",
      paper: "#FFFFFF",
      ink: "#1F2D3D",
      muted: "#4E6072",
      accent: "#2F6E9E",
      accentText: "#255A82",
      seal: "#2F6E9E",
      sealInk: "#F5F8FA",
      env: "#DCE7EF",
      envFront: "#E7EFF5",
      envFlap: "#E1EBF2",
    },
  },
  fontClassName: caslon.variable,
  fontVars: { heading: "var(--font-caslon)", script: "var(--font-caslon)", body: "var(--font-sans)" },
  Cover: MediterraneoCover,
  renderEnvelope: envelope,
  Ornament: WaveOrnament,
  SectionHeading: heading("", WaveOrnament),
};

export const editorial: TemplateDefinition = {
  code: "editorial-minimal",
  defaultPalette: "blanco",
  palettes: {
    blanco: {
      key: "blanco",
      name: "Blanco y negro",
      bg: "#FFFFFF",
      paper: "#FFFFFF",
      ink: "#111111",
      muted: "#555555",
      accent: "#111111",
      accentText: "#111111",
      seal: "#111111",
      sealInk: "#FFFFFF",
      env: "#EDEDED",
      envFront: "#F5F5F5",
      envFlap: "#F0F0F0",
    },
  },
  fontClassName: fraunces.variable,
  fontVars: { heading: "var(--font-fraunces)", script: "var(--font-fraunces)", body: "var(--font-sans)" },
  Cover: EditorialCover,
  renderEnvelope: envelope,
  Ornament: RuleOrnament,
  SectionHeading: heading("tracking-tight", RuleOrnament),
};
