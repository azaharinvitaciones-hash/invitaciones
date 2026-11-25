import type { CSSProperties, ReactNode } from "react";
import { getInvitationMessages } from "@/i18n";
import { formatDotDate, formatLongDate, formatShortDate } from "@/invitation/format";
import { mediaUrl } from "@/invitation/media";
import type { CoverProps, TemplateDefinition } from "../types";
import { MarfilEnvelope } from "../sobre-marfil/envelope";
import { HeroImage, Twinkles, rise } from "../photo";
import { bodoni, caslon, fraunces, marcellus } from "./fonts";

/**
 * Cuatro plantillas adicionales (Noche Dorada, Terracota, Mediterráneo, Editorial).
 * Comparten el sobre con sello (con la paleta de cada una) y las secciones; cambian portada,
 * tipografías, ornamentos y paleta.
 */

const kickerFor = (lang: string, type: "boda" | "quince") =>
  lang === "en" ? (type === "boda" ? "We're getting married" : "My quinceañera") : type === "boda" ? "Nos casamos" : "Mis 15 años";

function Names({
  p1,
  p2,
  className,
  style,
  amp = "&",
  ampClass,
}: {
  p1: string;
  p2: string | null;
  className: string;
  style?: CSSProperties;
  amp?: string;
  ampClass?: string;
}) {
  return (
    <h1 className={className} style={style}>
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
        <Orn className="inv-orn w-32" />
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
  const photo = mediaUrl(content.hero?.photo);
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden px-6 py-20 text-center">
      {photo && (
        <>
          <HeroImage src={photo} />
          {/* La foto se funde con el azul noche: arriba se ve, abajo se vuelve cielo */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--inv-bg) 35%, transparent) 0%, color-mix(in srgb, var(--inv-bg) 55%, transparent) 45%, var(--inv-bg) 100%)",
            }}
          />
        </>
      )}
      <Twinkles />
      <span aria-hidden className="pointer-events-none absolute inset-5 rounded-[2rem] border border-inv-accent/60" />
      <span aria-hidden className="pointer-events-none absolute inset-7 rounded-[1.6rem] border border-inv-accent/25" />
      <div className="relative max-w-lg [filter:drop-shadow(0_2px_14px_rgb(0_0_0/0.45))]">
        <p {...rise(0, "text-xs tracking-[0.5em] text-inv-accent-text uppercase")}>{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</p>
        <Names
          {...rise(1, "inv-foil mt-8 font-inv-heading text-[clamp(3.6rem,17vw,7rem)] leading-[1.02] italic")}
          p1={w.partner_1_name}
          p2={w.partner_2_name}
        />
        <div {...rise(2)}>
          <StarOrnament className="mx-auto mt-8 w-44" />
          <p className="mt-6 font-inv-heading text-3xl tracking-[0.2em]">{formatDotDate(w.event_at, w.timezone)}</p>
          <p className="mt-2 text-sm text-inv-muted first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
        </div>
        <div {...rise(3)}>
          {content.hero?.subtitle && <p className="mt-6 text-lg">{content.hero.subtitle}</p>}
          <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
        </div>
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
  const photo = mediaUrl(content.hero?.photo);
  const kicker = content.hero?.kicker ?? kickerFor(lang, w.event_type);
  return (
    <section className="relative flex min-h-[100svh] items-end justify-center px-5 pt-16 pb-12 text-center">
      {/* Sol de fondo detrás del arco */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-6 left-1/2 size-[28rem] -translate-x-1/2 rounded-full opacity-60 blur-2xl"
        style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--inv-accent) 45%, transparent), transparent 65%)" }}
      />
      <div className={`relative w-full max-w-md overflow-hidden rounded-t-[999px] bg-inv-accent/15 pb-10 ${photo ? "px-3 pt-3" : "px-6 pt-24"}`}>
        {photo ? (
          // Arco de hacienda con la foto de la pareja
          <div className="relative aspect-[3/4] overflow-hidden rounded-t-[999px]" style={{ "--inv-accent": "#FBE9D8" } as CSSProperties}>
            <HeroImage src={photo} />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#3B2A22]/75 via-transparent to-[#3B2A22]/25" />
            <span aria-hidden className="pointer-events-none absolute inset-3 rounded-t-[999px] border border-white/55" />
            <div className="absolute inset-x-0 top-[22%]">
              <SunOrnament className="mx-auto w-44" />
            </div>
            <p {...rise(0, "inv-on-photo absolute inset-x-0 bottom-8 text-xs tracking-[0.45em] text-white uppercase")}>{kicker}</p>
          </div>
        ) : (
          <>
            <SunOrnament className="mx-auto w-48" />
            <p className="mt-6 text-xs tracking-[0.4em] text-inv-accent-text uppercase">{kicker}</p>
          </>
        )}
        <div className={photo ? "px-3" : undefined}>
          <Names
            {...rise(1, "mt-8 font-inv-heading text-[clamp(3rem,13vw,4.75rem)] leading-[1.05] uppercase tracking-wide")}
            p1={w.partner_1_name}
            p2={w.partner_2_name}
            amp="y"
          />
          <p className="mt-6 font-inv-heading text-xl">{formatShortDate(w.event_at, w.timezone, lang)}</p>
          {content.hero?.subtitle && <p className="mt-4 text-pretty">{content.hero.subtitle}</p>}
          <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
        </div>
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
  const photo = mediaUrl(content.hero?.photo);
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center px-5 py-16 text-center">
      <div className="relative w-full max-w-md p-3 shadow-[0_40px_80px_-40px_rgba(31,45,61,0.55)]" style={tile}>
        <div className="bg-inv-paper">
          {photo && (
            <div className="relative aspect-[4/5] overflow-hidden">
              <HeroImage src={photo} />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-inv-paper via-transparent to-transparent" />
            </div>
          )}
          {/* Con foto, la tarjeta sube y se monta sobre ella */}
          <div className={photo ? "relative mx-4 -mt-28 bg-inv-paper px-5 pt-10 pb-12 shadow-[0_-20px_40px_-30px_rgba(31,45,61,0.5)]" : "px-6 py-14"}>
            <p {...rise(0, "text-xs tracking-[0.4em] text-inv-accent-text uppercase")}>{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</p>
            <Names
              {...rise(1, "mt-6 font-inv-heading text-[clamp(3rem,13vw,4.5rem)] leading-[1.05]")}
              p1={w.partner_1_name}
              p2={w.partner_2_name}
            />
            <div {...rise(2)}>
              <WaveOrnament className="mx-auto mt-6 w-40" />
              <p className="mt-4 font-inv-heading text-2xl tracking-[0.15em]">{formatDotDate(w.event_at, w.timezone)}</p>
              {content.hero?.subtitle && <p className="mt-4 text-pretty text-inv-muted">{content.hero.subtitle}</p>}
              <Greeting greeting={greeting} reserved={reserved} rsvp={t.skipToRsvp} />
            </div>
          </div>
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
  const photo = mediaUrl(content.hero?.photo);
  // Con foto: portada de revista en blanco y negro; el texto pasa a blanco cambiando los tokens.
  const onPhoto = photo ? ({ "--inv-ink": "#FFFFFF", "--inv-muted": "#E2E2E2", color: "#FFFFFF" } as CSSProperties) : undefined;
  return (
    <section className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden px-6 py-12" style={onPhoto}>
      {photo && (
        <>
          <HeroImage src={photo} imgClassName="grayscale contrast-125" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/80" />
        </>
      )}
      <div {...rise(0, "relative flex items-baseline justify-between gap-4 border-b-2 border-inv-ink pb-3 text-[0.7rem] tracking-[0.25em] whitespace-nowrap uppercase")}>
        <span>{content.hero?.kicker ?? kickerFor(lang, w.event_type)}</span>
        <span>{photo ? `${lang === "en" ? "Edition" : "Edición"} ${y}` : y}</span>
      </div>
      <div className={`relative py-10 ${photo ? "inv-on-photo" : ""}`}>
        <Names
          {...rise(1, "font-inv-heading text-[clamp(3.5rem,19vw,8rem)] leading-[0.9] tracking-tight")}
          p1={w.partner_1_name}
          p2={w.partner_2_name}
          ampClass="block font-inv-heading text-[0.5em] italic text-inv-muted"
        />
        <p {...rise(2, "mt-8 font-inv-heading text-[clamp(4rem,24vw,9rem)] leading-none tabular-nums italic")}>
          {d}.{m}
        </p>
        <p className="mt-3 text-sm tracking-wide uppercase first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
        {content.hero?.subtitle && <p className="mt-6 max-w-sm text-lg">{content.hero.subtitle}</p>}
      </div>
      <div {...rise(3, "relative border-t-2 border-inv-ink pt-6")}>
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
      env: "#2E3A5C",
      envFront: "#2A3554",
      envFlap: "#36446A",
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
