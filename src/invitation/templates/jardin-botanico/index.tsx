import type { ReactNode } from "react";
import { formatLongDate, formatShortDate } from "@/invitation/format";
import { getInvitationMessages } from "@/i18n";
import type { CoverProps, TemplateDefinition } from "../types";
import { playfair } from "./fonts";
import { JardinEnvelope } from "./envelope";
import { LeafDivider, Sprig } from "./botanical";
import { mediaUrl } from "@/invitation/media";
import { HeroImage, rise } from "../photo";

function SectionHeading({ children, id, kicker }: { children: ReactNode; id?: string; kicker?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <LeafDivider className="inv-orn w-28" />
      {kicker && <p className="text-xs tracking-[0.35em] text-inv-muted uppercase">{kicker}</p>}
      <h2 id={id} className="font-inv-heading text-4xl italic sm:text-5xl">
        {children}
      </h2>
    </div>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <Sprig className="absolute top-[30%] -left-16 w-44 rotate-[160deg] opacity-40" />
      <Sprig className="absolute top-[62%] -right-16 w-48 rotate-[-20deg] opacity-40" flip />
    </div>
  );
}

function Cover({ inv, content, greeting, reserved }: CoverProps) {
  const t = getInvitationMessages(inv.group.language);
  const lang = inv.group.language;
  const w = inv.wedding;
  const kicker = content.hero?.kicker ?? (lang === "en" ? (w.event_type === "boda" ? "We're getting married!" : "My quinceañera") : w.event_type === "boda" ? "¡Nos casamos!" : "Mis 15 años");
  const photo = mediaUrl(content.hero?.photo);
  const sprigTop = photo ? "-top-14 w-52" : "-top-10 w-40";
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden px-5 py-16 text-center">
      <div
        className={`relative w-full max-w-md rounded-t-[999px] rounded-b-[2rem] border border-inv-accent/50 bg-inv-paper/70 px-6 pb-12 shadow-[0_40px_80px_-50px_rgba(30,50,35,0.45)] ${photo ? "pt-3" : "pt-28"}`}
      >
        {photo && (
          // Ventana en arco con la foto de la pareja
          <div className="relative -mx-3 mb-10 aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-[1.5rem]">
            <HeroImage src={photo} />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            <span aria-hidden className="pointer-events-none absolute inset-3 rounded-t-[999px] rounded-b-[1rem] border border-white/60" />
            <p {...rise(0, "inv-on-photo absolute inset-x-0 bottom-8 text-xs tracking-[0.45em] text-white uppercase")}>{kicker}</p>
          </div>
        )}
        <Sprig className={`absolute left-1/2 z-10 -translate-x-[95%] rotate-[-35deg] ${sprigTop}`} />
        <Sprig className={`absolute left-1/2 z-10 -translate-x-[5%] rotate-[35deg] ${sprigTop}`} flip />
        {photo && <Sprig className="absolute top-[48%] -left-14 z-10 w-36 rotate-[150deg]" />}
        {photo && <Sprig className="absolute top-[36%] -right-14 z-10 w-36 rotate-[-25deg]" flip />}
        {!photo && <p className="text-xs tracking-[0.4em] text-inv-muted uppercase">{kicker}</p>}
        <h1 {...rise(1, "mt-6 font-inv-heading text-[clamp(3rem,13vw,4.75rem)] leading-[1.05] italic")}>
          <span className="block">{w.partner_1_name}</span>
          {w.partner_2_name && (
            <>
              <span className="my-1 block text-[0.5em] text-inv-accent-text not-italic">y</span>
              <span className="block">{w.partner_2_name}</span>
            </>
          )}
        </h1>
        <LeafDivider className="mx-auto mt-8 w-36" />
        <p className="mt-5 font-inv-heading text-xl">{formatShortDate(w.event_at, w.timezone, lang)}</p>
        <p className="text-sm text-inv-muted first-letter:uppercase">{formatLongDate(w.event_at, w.timezone, lang).split(",")[0]}</p>
        {content.hero?.subtitle && <p className="mt-6 text-lg text-pretty">{content.hero.subtitle}</p>}
        <div className="mt-10 rounded-2xl bg-inv-bg/80 px-5 py-6">
          <p className="font-inv-heading text-2xl italic">{greeting}</p>
          <p className="mt-2 text-sm text-inv-muted">{reserved}</p>
        </div>
        <a
          href="#rsvp"
          className="mt-8 inline-flex min-h-12 items-center rounded-full bg-inv-ink px-6 text-sm tracking-[0.15em] text-inv-paper uppercase shadow-lg transition hover:scale-[1.03]"
        >
          {t.skipToRsvp}
        </a>
      </div>
    </section>
  );
}

export const jardin: TemplateDefinition = {
  code: "jardin-botanico",
  defaultPalette: "eucalipto",
  palettes: {
    eucalipto: {
      key: "eucalipto",
      name: "Eucalipto",
      bg: "#F2F5EF",
      paper: "#FAFBF8",
      ink: "#23302A",
      muted: "#526057",
      accent: "#7E9C86",
      accentText: "#476552",
      seal: "#5E7F68",
      sealInk: "#F2F5EF",
      env: "#D5DFCF",
      envFront: "#E1E8DB",
      envFlap: "#DAE3D4",
    },
    rosa: {
      key: "rosa",
      name: "Rosa empolvado",
      bg: "#FAF3F1",
      paper: "#FDF9F8",
      ink: "#3A2A2A",
      muted: "#6A5654",
      accent: "#C89D99",
      accentText: "#8E5550",
      seal: "#A86C66",
      sealInk: "#FDF3F1",
      env: "#EFDCD8",
      envFront: "#F5E8E5",
      envFlap: "#F1E1DD",
    },
  },
  fontClassName: playfair.variable,
  fontVars: { heading: "var(--font-playfair)", script: "var(--font-playfair)", body: "var(--font-sans)" },
  Cover,
  renderEnvelope: (props) => <JardinEnvelope key="envelope" {...props} />,
  Ornament: LeafDivider,
  SectionHeading,
  Backdrop,
};
