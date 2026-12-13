import { getInvitationMessages, getMessages } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { Experience } from "./components/experience";
import { LazyRsvp } from "./components/rsvp-lazy";
import { mediaUrl } from "./media";
import {
  CalendarSection,
  CountdownSection,
  DemoBanner,
  FaqSection,
  GallerySection,
  GiftsSection,
  InvitationFooter,
  ItinerarySection,
  PhotoBand,
  Section,
  StorySection,
  VenuesSection,
} from "./sections";
import { getPalette, getTemplate } from "./templates/registry";
import { paletteStyle } from "./templates/types";
import { coupleTitle, pickContent, type ClosedInvitation, type OpenInvitation } from "./types";

export function monogramOf(w: { partner_1_name: string; partner_2_name: string | null }): string {
  const a = w.partner_1_name.trim()[0] ?? "";
  const b = w.partner_2_name?.trim()[0];
  return b ? `${a}&${b}` : a;
}

export function InvitationView({ token, inv, initiallyOpened = false }: { token: string; inv: OpenInvitation; initiallyOpened?: boolean }) {
  const lang = inv.group.language;
  const t = getInvitationMessages(lang);
  const tpl = getTemplate(inv.wedding.template_code);
  const palette = getPalette(tpl, inv.wedding.palette_key);
  const content = pickContent(inv);
  const seats = inv.group.seats_allocated;
  const title = coupleTitle(inv.wedding);
  const H = tpl.SectionHeading;
  const Backdrop = tpl.Backdrop;
  const props = { inv, content, tpl };

  return (
    <div className={`inv-root inv-paper relative min-h-svh ${tpl.fontClassName}`} style={paletteStyle(palette, tpl.fontVars)}>
      <Experience
        token={token}
        musicSrc={mediaUrl(content.music?.path)}
        initiallyOpened={initiallyOpened}
        lang={lang}
        envelope={tpl.renderEnvelope({ recipient: inv.group.display_name, monogram: monogramOf(inv.wedding), title })}
      >
        <DemoBanner inv={inv} />
        {inv.wedding.features.second_language && inv.wedding.languages.length > 1 && (
          <nav aria-label="Idioma / Language" className="fixed top-3 right-3 z-40 flex overflow-hidden rounded-full border border-inv-ink/15 bg-inv-paper/90 text-xs backdrop-blur">
            {inv.wedding.languages.map((l) => (
              <a
                key={l}
                href={`?lang=${l}`}
                hrefLang={l}
                aria-current={l === lang ? "true" : undefined}
                className={l === lang ? "bg-inv-ink px-3 py-2 text-inv-paper" : "px-3 py-2"}
              >
                {l.toUpperCase()}
              </a>
            ))}
          </nav>
        )}
        <main className="relative">
          {Backdrop && <Backdrop />}
          <tpl.Cover inv={inv} content={content} greeting={t.greeting(inv.group.display_name, seats)} reserved={t.reserved(seats)} />
          <CountdownSection {...props} />
          <StorySection {...props} />
          <PhotoBand {...props} />
          <VenuesSection {...props} />
          <ItinerarySection {...props} />
          <GallerySection {...props} />
          <GiftsSection {...props} />
          <FaqSection {...props} />
          <Section id="rsvp" className="text-center">
            <H id="rsvp-title">{t.rsvp.title}</H>
            <div className="mt-10 text-left">
              <LazyRsvp token={token} initial={inv} menuOptions={content.menu_options ?? []} />
            </div>
          </Section>
          <CalendarSection {...props} token={token} siteUrl={siteUrl} />
        </main>
        <InvitationFooter inv={inv} tpl={tpl} />
      </Experience>
    </div>
  );
}

export function ClosedInvitationView({ inv }: { inv: ClosedInvitation }) {
  const t = getMessages().invitation.closed;
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-[#F7F2EA] px-6 text-center text-[#2F3A2A]">
      <p className="font-heading text-5xl">{coupleTitle(inv.wedding)}</p>
      <div className="h-px w-24 bg-[#B08D4A]" />
      <h1 className="font-heading text-2xl italic">{t.title}</h1>
      <p className="max-w-sm text-[#5E6F55]">{t.body}</p>
    </main>
  );
}
