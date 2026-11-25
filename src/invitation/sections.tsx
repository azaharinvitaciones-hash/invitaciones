import Image from "next/image";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { getInvitationMessages, getMessages } from "@/i18n";
import { formatLongDate, formatShortDate, formatTime, timeZoneLabel } from "./format";
import { googleCalendarUrl } from "./calendar";
import { mediaUrl } from "./media";
import { coupleTitle, type LocalizedContent, type OpenInvitation } from "./types";
import type { TemplateDefinition } from "./templates/types";
import { Reveal } from "./components/reveal";
import { Countdown } from "./components/countdown";
import { CopyButton } from "./components/copy-button";


type SectionProps = { inv: OpenInvitation; content: LocalizedContent; tpl: TemplateDefinition };

export function Section({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`relative px-6 py-20 sm:py-28 ${className ?? ""}`}>
      <Reveal className="mx-auto max-w-xl">{children}</Reveal>
    </section>
  );
}

export function CountdownSection({ inv, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  const lang = inv.group.language;
  const H = tpl.SectionHeading;
  return (
    <Section className="text-center">
      <H>{t.countdown.title}</H>
      <div className="mt-10">
        <Countdown target={inv.wedding.event_at} />
      </div>
      <p className="mt-8 text-inv-muted first-letter:uppercase">
        {formatLongDate(inv.wedding.event_at, inv.wedding.timezone, lang)}
      </p>
    </Section>
  );
}

export function StorySection({ inv, content, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  const story = content.story;
  if (!story?.body) return null;
  const H = tpl.SectionHeading;
  const photo = mediaUrl(story.photo);
  return (
    <Section className="text-center">
      <H>{story.title ?? t.story}</H>
      {photo && (
        <div className="relative mx-auto mt-12 w-full max-w-sm">
          {/* Marco desplazado con el acento de la plantilla */}
          <span aria-hidden className="absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] border border-inv-accent" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)]">
            <Image src={photo} alt="" fill sizes="(max-width: 640px) 90vw, 384px" className="object-cover transition-transform duration-[1.5s] hover:scale-105" />
          </div>
        </div>
      )}
      <p className="mt-10 text-lg leading-relaxed text-pretty">{story.body}</p>
    </Section>
  );
}

export function VenuesSection({ inv, content, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  const lang = inv.group.language;
  const { venues, timezone } = inv.wedding;
  if (!venues.length && !content.dress_code?.body) return null;
  const H = tpl.SectionHeading;
  const Ornament = tpl.Ornament;
  return (
    <Section className="text-center">
      <H>{t.venues.title}</H>
      <p className="mt-3 text-sm text-inv-muted">{t.timezoneNote(timeZoneLabel(timezone, inv.wedding.event_at, lang))}</p>
      <div className="mt-10 space-y-12">
        {venues.map((v, i) => (
          <article key={`${v.kind}-${i}`} className="space-y-3">
            <p className="text-xs tracking-[0.3em] text-inv-accent-text uppercase">{t.venues.kinds[v.kind]}</p>
            {v.starts_at && <p className="inv-nums font-inv-heading text-4xl">{formatTime(v.starts_at, timezone, lang)}</p>}
            <h3 className="font-inv-heading text-2xl">{v.name}</h3>
            {v.address && <p className="text-inv-muted">{v.address}</p>}
            {v.notes && <p className="text-sm text-inv-muted">{v.notes}</p>}
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {v.maps_url && (
                <a
                  href={v.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t.venues.directions(v.name)} · ${t.venues.maps}`}
                  className="inline-flex min-h-12 items-center rounded-full border border-inv-ink/25 px-5 text-sm hover:border-inv-ink/60"
                >
                  {t.venues.maps}
                </a>
              )}
              {v.waze_url && (
                <a
                  href={v.waze_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t.venues.directions(v.name)} · ${t.venues.waze}`}
                  className="inline-flex min-h-12 items-center rounded-full border border-inv-ink/25 px-5 text-sm hover:border-inv-ink/60"
                >
                  {t.venues.waze}
                </a>
              )}
            </div>
            {i < venues.length - 1 && <Ornament className="mx-auto mt-10 w-32" />}
          </article>
        ))}
      </div>
      {content.dress_code?.body && (
        <div className="mt-16 rounded-[2rem] border border-inv-ink/10 bg-inv-paper/70 px-6 py-8">
          <p className="text-xs tracking-[0.3em] text-inv-accent-text uppercase">{content.dress_code.title ?? t.dressCode}</p>
          <p className="mt-3 font-inv-heading text-2xl">{content.dress_code.body}</p>
        </div>
      )}
    </Section>
  );
}

export function ItinerarySection({ inv, content, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  if (!inv.wedding.features.itinerary || !content.itinerary?.length) return null;
  const H = tpl.SectionHeading;
  return (
    <Section>
      <div className="text-center">
        <H>{t.itinerary}</H>
      </div>
      <ol className="relative mt-12 space-y-8 border-l border-inv-accent/50 pl-8">
        {content.itinerary.map((item, i) => (
          <li key={i} className="relative">
            <span aria-hidden className="absolute top-2 -left-[2.32rem] size-3 rounded-full border border-inv-accent bg-inv-bg" />
            <p className="inv-nums font-inv-heading text-2xl">{item.time}</p>
            <p className="font-medium">{item.title}</p>
            {item.description && <p className="text-sm text-inv-muted">{item.description}</p>}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function galleryUrls(inv: OpenInvitation): string[] {
  const photos = inv.wedding.features.gallery ? inv.wedding.gallery : [];
  return photos.map((p) => mediaUrl(p.path)).filter((u): u is string => Boolean(u));
}

/**
 * Franja de foto a sangre (la primera de la galería) con los nombres y la fecha encima.
 * Corta el ritmo entre secciones; solo aparece si hay galería con al menos 4 fotos.
 */
export function PhotoBand({ inv }: SectionProps) {
  const urls = galleryUrls(inv);
  if (urls.length < 4) return null;
  const w = inv.wedding;
  return (
    <section aria-hidden className="relative h-[75svh] min-h-[26rem] overflow-hidden">
      <Image src={urls[0]} alt="" fill sizes="100vw" className="object-cover" loading="lazy" />
      <div className="absolute inset-0 bg-black/30" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[var(--inv-bg)] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--inv-bg)] to-transparent" />
      <Reveal className="relative flex h-full flex-col items-center justify-center px-6 text-center text-white">
        <p className="inv-on-photo font-inv-script text-[clamp(3rem,14vw,6rem)] leading-none">{coupleTitle(w)}</p>
        <p className="inv-on-photo mt-4 text-sm tracking-[0.4em] uppercase">{formatShortDate(w.event_at, w.timezone, inv.group.language)}</p>
      </Reveal>
    </section>
  );
}

export function GallerySection({ inv, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  const all = galleryUrls(inv);
  // La primera foto ya se usó en la franja (PhotoBand) cuando hay suficientes.
  const urls = all.length >= 4 ? all.slice(1) : all;
  if (!urls.length) return null;
  const H = tpl.SectionHeading;
  // Mosaico en grupos de 4: una ancha, una vertical y dos cuadradas. El último grupo, si está
  // incompleto, se reparte para no dejar huecos.
  const shape = (i: number) => {
    const pos = i % 4;
    const groupSize = Math.min(4, urls.length - (i - pos));
    if (pos === 0) return "col-span-2 aspect-[16/10]";
    if (groupSize === 4) return pos === 1 ? "row-span-2 aspect-[1/2]" : "aspect-square";
    if (groupSize === 3) return "aspect-square";
    return "col-span-2 aspect-[16/10]";
  };
  return (
    <section className="relative px-4 py-20 sm:py-28">
      <Reveal className="mx-auto max-w-2xl text-center">
        <H>{t.gallery}</H>
        <div className="mt-10 grid grid-flow-dense grid-cols-2 gap-3">
          {urls.map((src, i) => (
            <div key={src} className={`group relative overflow-hidden rounded-2xl shadow-[0_20px_40px_-25px_rgba(0,0,0,0.5)] ${shape(i)}`}>
              <Image
                src={src}
                alt=""
                fill
                sizes="(max-width: 640px) 90vw, 672px"
                className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-110"
                loading="lazy"
              />
              <span aria-hidden className="pointer-events-none absolute inset-2 rounded-xl border border-white/40 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

export function GiftsSection({ inv, content, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  const gifts = content.gifts;
  if (!gifts || (!gifts.body && !gifts.links?.length && !gifts.bank)) return null;
  const H = tpl.SectionHeading;
  const bank = gifts.bank;
  const rows = bank
    ? ([
        [t.gifts.bankName, bank.bank],
        [t.gifts.accountType, bank.account_type],
        [t.gifts.number, bank.number],
        [t.gifts.holder, bank.holder],
        [t.gifts.idNumber, bank.id_number],
      ].filter(([, v]) => v) as [string, string][])
    : [];
  return (
    <Section className="text-center">
      <H>{gifts.title ?? t.gifts.title}</H>
      {gifts.body && <p className="mt-6 text-lg text-pretty">{gifts.body}</p>}
      {gifts.links?.length ? (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {gifts.links.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center rounded-full bg-inv-ink px-6 text-inv-paper"
            >
              {l.label}
            </a>
          ))}
        </div>
      ) : null}
      {rows.length > 0 && (
        <div className="mt-10 rounded-[2rem] border border-inv-ink/10 bg-inv-paper/70 p-6 text-left">
          <p className="text-center text-xs tracking-[0.3em] text-inv-accent-text uppercase">{t.gifts.bank}</p>
          <dl className="mt-4 divide-y divide-inv-ink/10">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <dt className="text-xs text-inv-muted">{label}</dt>
                  <dd className="font-medium break-all">{value}</dd>
                </div>
                {label === t.gifts.number && <CopyButton value={value} label={label} />}
              </div>
            ))}
          </dl>
        </div>
      )}
    </Section>
  );
}

export function FaqSection({ inv, content, tpl }: SectionProps) {
  const t = getInvitationMessages(inv.group.language);
  if (!content.faq?.length) return null;
  const H = tpl.SectionHeading;
  return (
    <Section>
      <div className="text-center">
        <H>{t.faq}</H>
      </div>
      <div className="mt-10 divide-y divide-inv-ink/10 border-y border-inv-ink/10">
        {content.faq.map((f, i) => (
          <details key={i} className="group py-5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-inv-accent/50 text-inv-accent-text transition-transform duration-300 group-open:rotate-45">
                <Plus className="size-4" />
              </span>
            </summary>
            <p className="pt-3 text-inv-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function CalendarSection({ inv, token, tpl, siteUrl }: SectionProps & { token: string; siteUrl: string }) {
  const t = getInvitationMessages(inv.group.language);
  const lang = inv.group.language;
  const H = tpl.SectionHeading;
  const venue = inv.wedding.venues.find((v) => v.kind === "ceremonia") ?? inv.wedding.venues[0];
  const google = googleCalendarUrl({
    uid: `${inv.wedding.id}@invitaciones`,
    title: t.calendar.eventTitle(coupleTitle(inv.wedding), inv.wedding.event_type),
    start: inv.wedding.event_at,
    location: venue ? [venue.name, venue.address].filter(Boolean).join(", ") : null,
    url: `${siteUrl}/i/${token}`,
  });
  return (
    <Section className="text-center">
      <H>{t.calendar.title}</H>
      <p className="mt-4 text-inv-muted first-letter:uppercase">
        {formatLongDate(inv.wedding.event_at, inv.wedding.timezone, lang)} · {formatTime(inv.wedding.event_at, inv.wedding.timezone)}
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <a
          href={google}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center rounded-full border border-inv-ink/25 px-6 hover:border-inv-ink/60"
        >
          {t.calendar.google}
        </a>
        <a
          href={`/i/${token}/calendario.ics`}
          className="inline-flex min-h-12 items-center justify-center rounded-full border border-inv-ink/25 px-6 hover:border-inv-ink/60"
        >
          {t.calendar.ics}
        </a>
      </div>
    </Section>
  );
}

export function InvitationFooter({ inv, tpl }: { inv: OpenInvitation; tpl: TemplateDefinition }) {
  const t = getInvitationMessages(inv.group.language);
  const brand = getMessages().brand.name;
  const Ornament = tpl.Ornament;
  return (
    <footer className="px-6 pt-10 pb-28 text-center text-sm text-inv-muted">
      <Ornament className="mx-auto mb-8 w-28" />
      <p className="font-inv-script text-3xl text-inv-ink">{coupleTitle(inv.wedding)}</p>
      {inv.wedding.privacy_notice_md && (
        <details className="mx-auto mt-8 max-w-md text-left">
          <summary className="min-h-11 cursor-pointer text-center underline underline-offset-4">{t.privacy}</summary>
          <p className="mt-3 text-xs leading-relaxed">{inv.wedding.privacy_notice_md}</p>
        </details>
      )}
      <p className="mt-6 text-xs">{t.footer(brand)}</p>
    </footer>
  );
}

export function DemoBanner({ inv }: { inv: OpenInvitation }) {
  const t = getInvitationMessages(inv.group.language);
  if (!inv.wedding.is_demo) return null;
  const until = inv.wedding.demo_expires_at ? formatShortDate(inv.wedding.demo_expires_at, inv.wedding.timezone) : "";
  return (
    <>
      <div className="sticky top-0 z-30 bg-inv-ink px-4 py-2 text-center text-xs tracking-wide text-inv-paper">
        {t.demo.banner(until)}
      </div>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-20 grid place-items-center overflow-hidden select-none"
      >
        <span className="-rotate-30 font-inv-heading text-[28vw] leading-none tracking-widest text-inv-ink/[0.04] uppercase">
          {t.demo.watermark}
        </span>
      </div>
    </>
  );
}
