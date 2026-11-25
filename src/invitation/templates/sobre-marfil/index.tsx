import type { ReactNode } from "react";
import { formatDotDate, formatLongDate } from "@/invitation/format";
import { getInvitationMessages } from "@/i18n";
import type { CoverProps, TemplateDefinition } from "../types";
import { pinyon } from "./fonts";
import { MarfilEnvelope } from "./envelope";
import { mediaUrl } from "@/invitation/media";
import { HeroImage, ScrollCue, rise } from "../photo";

function Ornament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 16" className={className} aria-hidden>
      <path d="M0 8h62M98 8h62" stroke="var(--inv-accent)" strokeWidth="0.8" />
      <path d="M80 2l6 6-6 6-6-6z" fill="none" stroke="var(--inv-accent)" strokeWidth="0.9" />
      <circle cx="68" cy="8" r="1.4" fill="var(--inv-accent)" />
      <circle cx="92" cy="8" r="1.4" fill="var(--inv-accent)" />
    </svg>
  );
}

function SectionHeading({ children, id, kicker }: { children: ReactNode; id?: string; kicker?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {kicker && <p className="text-xs tracking-[0.35em] text-inv-muted uppercase">{kicker}</p>}
      <h2 id={id} className="font-inv-heading text-4xl font-medium tracking-wide sm:text-5xl">
        {children}
      </h2>
      <Ornament className="inv-orn w-36" />
    </div>
  );
}

function Cover({ inv, content, greeting, reserved }: CoverProps) {
  const t = getInvitationMessages(inv.group.language);
  const lang = inv.group.language;
  const w = inv.wedding;
  const kicker = content.hero?.kicker ?? (lang === "en" ? (w.event_type === "boda" ? "We're getting married" : "My quinceañera") : w.event_type === "boda" ? "Nos casamos" : "Mis 15 años");
  const photo = mediaUrl(content.hero?.photo);

  if (photo) {
    return (
      <section className="relative">
        {/* Foto a sangre con doble marco dorado y nombres en caligrafía */}
        <div className="relative flex min-h-[100svh] items-end justify-center overflow-hidden px-6 pb-24 text-center text-white">
          <HeroImage src={photo} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/20 to-black/85" />
          <span aria-hidden className="pointer-events-none absolute inset-4 border border-[#E9D3A8]/70 sm:inset-8" />
          <span aria-hidden className="pointer-events-none absolute inset-6 border border-[#E9D3A8]/35 sm:inset-10" />
          <p {...rise(0, "inv-on-photo absolute top-14 inset-x-0 text-xs tracking-[0.5em] uppercase")}>{kicker}</p>
          <div className="relative max-w-lg">
            <h1 {...rise(1, "inv-on-photo font-inv-script text-[clamp(4.2rem,20vw,8rem)] leading-[0.95]")}>
              <span className="block">{w.partner_1_name}</span>
              {w.partner_2_name && (
                <>
                  <span className="block font-inv-heading text-[0.4em] text-[#E9D3A8] italic">&amp;</span>
                  <span className="block">{w.partner_2_name}</span>
                </>
              )}
            </h1>
            <div {...rise(2)}>
              <Ornament className="mx-auto mt-6 w-44" />
              <p className="inv-on-photo mt-5 font-inv-heading text-2xl tracking-[0.3em]">{formatDotDate(w.event_at, w.timezone)}</p>
            </div>
          </div>
          <ScrollCue className="text-white" />
        </div>

        <div className="relative px-6 py-20 text-center">
          <div className="mx-auto max-w-md">
            <p className="text-sm tracking-wide text-inv-muted first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
            {content.hero?.subtitle && <p className="mt-4 font-inv-heading text-3xl italic text-balance">{content.hero.subtitle}</p>}
            <div className="mx-auto mt-10 rounded-[2rem] border border-inv-accent/40 bg-inv-paper px-6 py-8 shadow-[0_30px_60px_-40px_rgba(80,60,30,0.5)]">
              <p className="font-inv-script text-4xl text-inv-accent-text">{greeting}</p>
              <p className="mt-3 text-sm tracking-wide text-inv-muted">{reserved}</p>
              <a
                href="#rsvp"
                className="mt-8 inline-flex min-h-12 items-center rounded-full bg-inv-ink px-7 text-sm tracking-[0.2em] text-inv-paper uppercase shadow-lg transition hover:scale-[1.03]"
              >
                {t.skipToRsvp}
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative flex min-h-[100svh] items-center justify-center px-6 py-20 text-center">
      {/* Doble marco dorado */}
      <span aria-hidden className="pointer-events-none absolute inset-4 border border-inv-accent/50 sm:inset-8" />
      <span aria-hidden className="pointer-events-none absolute inset-6 border border-inv-accent/25 sm:inset-10" />
      <div className="relative max-w-lg">
        <p className="text-xs tracking-[0.45em] text-inv-muted uppercase">{kicker}</p>
        <h1 className="mt-8 font-inv-script text-[clamp(3.6rem,17vw,6.5rem)] leading-[1.05] text-inv-ink">
          <span className="block">{w.partner_1_name}</span>
          {w.partner_2_name && (
            <>
              <span className="block font-inv-heading text-[0.45em] text-inv-accent-text italic">&amp;</span>
              <span className="block">{w.partner_2_name}</span>
            </>
          )}
        </h1>
        <Ornament className="mx-auto mt-8 w-40" />
        <p className="mt-6 font-inv-heading text-2xl tracking-[0.25em]">{formatDotDate(w.event_at, w.timezone)}</p>
        <p className="mt-2 text-sm text-inv-muted first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang)}</p>
        {content.hero?.subtitle && <p className="mt-6 font-inv-heading text-xl italic">{content.hero.subtitle}</p>}

        <div className="mx-auto mt-14 max-w-xs border-t border-inv-accent/40 pt-8">
          <p className="font-inv-heading text-2xl italic">{greeting}</p>
          <p className="mt-2 text-sm tracking-wide text-inv-muted">{reserved}</p>
        </div>

        <a
          href="#rsvp"
          className="mt-12 inline-flex min-h-12 items-center rounded-full border border-inv-ink/30 px-6 text-sm tracking-[0.2em] uppercase hover:border-inv-ink"
        >
          {t.skipToRsvp}
        </a>
      </div>
    </section>
  );
}

export const marfil: TemplateDefinition = {
  code: "sobre-marfil",
  defaultPalette: "marfil",
  palettes: {
    marfil: {
      key: "marfil",
      name: "Marfil y oro",
      bg: "#F7F2EA",
      paper: "#FBF8F2",
      ink: "#2E2A24",
      muted: "#655C50",
      accent: "#B08D57",
      accentText: "#86663A",
      seal: "#7A1F2B",
      sealInk: "#F3D9B8",
      env: "#E7DCC8",
      envFront: "#EFE6D6",
      envFlap: "#E9DFCC",
    },
    salvia: {
      key: "salvia",
      name: "Salvia",
      bg: "#F3F4EE",
      paper: "#F9FAF6",
      ink: "#29312A",
      muted: "#5A6257",
      accent: "#8A9B7E",
      accentText: "#55654B",
      seal: "#4F5E46",
      sealInk: "#E9EEDD",
      env: "#DEE3D5",
      envFront: "#E8ECE1",
      envFlap: "#E2E7D9",
    },
  },
  fontClassName: pinyon.variable,
  fontVars: { heading: "var(--font-serif)", script: "var(--font-pinyon)", body: "var(--font-sans)" },
  Cover,
  renderEnvelope: (props) => <MarfilEnvelope key="envelope" {...props} />,
  Ornament,
  SectionHeading,
};
