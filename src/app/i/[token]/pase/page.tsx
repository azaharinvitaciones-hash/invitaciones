import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getInvitationMessages, getMessages } from "@/i18n";
import { getInvitation } from "@/lib/invitation/data";
import { passQrSvg } from "@/lib/invitation/qr";
import { formatLongDate, formatTime } from "@/invitation/format";
import { getPalette, getTemplate } from "@/invitation/templates/registry";
import { paletteStyle } from "@/invitation/templates/types";
import { coupleTitle } from "@/invitation/types";

export const instant = false;
export const metadata: Metadata = { title: getMessages().invitation.pass.title, robots: { index: false, follow: false } };

export default function PassPage({ params }: PageProps<"/i/[token]/pase">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-[#F7F2EA]" />}>
      <Pass params={params} />
    </Suspense>
  );
}

async function Pass({ params }: { params: PageProps<"/i/[token]/pase">["params"] }) {
  await connection();
  const { token } = await params;
  const inv = await getInvitation(token);
  if (!inv || inv.closed) notFound();
  const t = getInvitationMessages(inv.group.language).pass;
  const tpl = getTemplate(inv.wedding.template_code);
  const palette = getPalette(tpl, inv.wedding.palette_key);
  const Ornament = tpl.Ornament;
  const w = inv.wedding;

  if (!inv.pass_code) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-[#F7F2EA] px-6 text-center">
        <p className="max-w-sm">{t.unavailable}</p>
        <Link href={`/i/${token}#rsvp`} className="underline underline-offset-4">
          {t.back}
        </Link>
      </main>
    );
  }

  const svg = await passQrSvg(inv.pass_code, palette.ink);
  const attendees = inv.group.guests.filter((g) => g.attending);

  return (
    <div className={`inv-root inv-paper min-h-svh ${tpl.fontClassName}`} style={paletteStyle(palette, tpl.fontVars)}>
      <main className="mx-auto flex max-w-sm flex-col items-center px-5 py-10 text-center">
        <article className="w-full rounded-[2rem] border border-inv-accent/50 bg-inv-paper px-6 py-8 shadow-[0_30px_60px_-35px_rgba(0,0,0,0.35)]">
          <p className="text-xs tracking-[0.4em] text-inv-muted uppercase">{t.title}</p>
          <h1 className="mt-4 font-inv-script text-5xl leading-tight">{coupleTitle(w)}</h1>
          <p className="mt-2 text-sm text-inv-muted first-letter:uppercase">
            {formatLongDate(w.event_at, w.timezone)} · {formatTime(w.event_at, w.timezone)}
          </p>
          <Ornament className="mx-auto my-6 w-28" />
          <p className="font-inv-heading text-2xl">{inv.group.display_name}</p>
          <p className="mt-1 text-sm tracking-wide uppercase">{t.admits(inv.rsvp.attending_count)}</p>
          {inv.group.table_name && (
            <p className="mt-1 text-sm text-inv-muted">
              {t.table}: {inv.group.table_name}
            </p>
          )}
          <div
            className="mx-auto mt-6 w-56 rounded-2xl bg-white p-3"
            role="img"
            aria-label={`QR · ${inv.group.display_name}`}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="mt-4 text-xs text-inv-muted">{t.showAtEntrance}</p>
          <ul className="mt-6 space-y-1 border-t border-inv-ink/10 pt-4 text-sm">
            {attendees.map((g) => (
              <li key={g.id}>{g.full_name}</li>
            ))}
          </ul>
        </article>
        <a
          href={`/i/${token}/pase/imagen`}
          download={`pase-${w.slug}.png`}
          className="mt-8 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-inv-ink px-6 text-inv-paper"
        >
          {t.save}
        </a>
        <Link href={`/i/${token}`} className="mt-4 inline-flex min-h-12 items-center underline underline-offset-4">
          {t.back}
        </Link>
      </main>
    </div>
  );
}
