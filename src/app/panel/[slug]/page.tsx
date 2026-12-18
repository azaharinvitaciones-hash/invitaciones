import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { loadPanel } from "@/lib/panel/context";
import { getPanelStats, listPanelGroups } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { daysFromNow } from "@/lib/dates";
import { formatShortDate } from "@/invitation/format";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

/** Resumen en tiempo real: lo primero que ve la pareja, pensado para leerse en el teléfono. */
export default async function PanelSummaryPage({ params }: PageProps<"/panel/[slug]">) {
  const { slug } = await params;
  const { user, wedding } = await loadPanel(slug);
  const { stats, groups } = await withUser(user.id, async (tx) => ({
    stats: await getPanelStats(tx, wedding.id),
    groups: await listPanelGroups(tx, wedding.id),
  }));
  const t = getMessages().panel.summary;
  const responded = stats.confirmed_groups + stats.declined_groups;
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
  const deadline = wedding.rsvp_deadline ?? wedding.event_at;
  const deadlineDays = daysFromNow(deadline);
  const recent = groups
    .filter((g) => g.responded_at)
    .sort((a, b) => +new Date(b.responded_at!) - +new Date(a.responded_at!))
    .slice(0, 6);

  const answers = [
    { status: "confirmado", label: t.confirmed, value: stats.confirmed_groups, dot: "bg-success" },
    { status: "pendiente", label: t.pending, value: stats.pending_groups, dot: "bg-warning" },
    { status: "rechazado", label: t.declined, value: stats.declined_groups, dot: "bg-destructive/70" },
  ] as const;
  const delivery = [
    { label: t.sent, value: stats.sent },
    { label: t.opened, value: stats.opened },
  ];

  return (
    <div className="space-y-5 md:space-y-6">
      {/* La cifra que importa: cuántas personas vienen. */}
      <section
        aria-labelledby="people-label"
        className="dark-band -mx-4 bg-background px-5 pt-5 pb-6 shadow-[0_24px_48px_-36px_rgb(31_39_28/0.45)] sm:mx-0 sm:rounded-lg sm:px-8 sm:py-8"
      >
        <p id="people-label" className="text-sm text-muted-foreground">
          {t.people}
        </p>
        <p className="mt-1 flex items-baseline gap-3" data-testid="people-confirmed">
          <span className="nums font-heading text-[4.25rem] leading-none font-medium sm:text-7xl">{stats.people_confirmed}</span>{" "}
          <span className="text-base text-muted-foreground">{t.ofSeats(stats.seats)}</span>
        </p>
        <div
          className="mt-5 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={t.people}
          aria-valuemin={0}
          aria-valuemax={stats.seats}
          aria-valuenow={stats.people_confirmed}
        >
          <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${pct(stats.people_confirmed, stats.seats)}%` }} />
        </div>
      </section>

      {/* Respuestas: cada estado lleva a la lista ya filtrada. */}
      <section aria-labelledby="answers-title" className="overflow-hidden rounded-lg border bg-card">
        <div className="space-y-3 px-4 pt-4 pb-4 sm:px-6 sm:pt-5">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <h2 id="answers-title" className="font-heading text-2xl leading-tight font-medium">
              {t.responses}
            </h2>
            <p className="text-sm text-muted-foreground">{t.deadline(formatShortDate(new Date(deadline).toISOString(), wedding.timezone), deadlineDays)}</p>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={t.responded(responded, stats.groups)}>
            <div className="h-full bg-success" style={{ width: `${pct(stats.confirmed_groups, stats.groups)}%` }} />
            <div className="h-full bg-destructive/60" style={{ width: `${pct(stats.declined_groups, stats.groups)}%` }} />
          </div>
          <p className="text-sm">{t.responded(responded, stats.groups)}</p>
        </div>
        <ul className="grid grid-cols-3 divide-x border-t">
          {answers.map((a) => (
            <li key={a.status}>
              <Link
                href={`/panel/${slug}/invitados?estado=${a.status}`}
                className="flex h-full min-h-20 flex-col justify-between gap-2 px-3 py-3 transition-colors hover:bg-secondary/50 active:bg-secondary/60 sm:px-6"
              >
                <span className="flex items-center gap-1.5 text-[0.8rem] leading-tight text-muted-foreground sm:text-sm">
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${a.dot}`} />
                  {a.label}
                </span>
                <span className="nums font-heading text-[2rem] leading-none font-medium">{a.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Entrega de la invitación. */}
      <dl className="grid grid-cols-2 gap-3">
        {delivery.map((d) => (
          <div key={d.label} className="space-y-2 rounded-lg border bg-card px-4 py-3 sm:px-6">
            <dt className="text-sm text-muted-foreground">{d.label}</dt>
            <dd className="flex items-baseline gap-1">
              <span className="nums font-heading text-[1.75rem] leading-none font-medium">{d.value}</span>
              <span className="nums text-sm text-muted-foreground">/ {stats.groups}</span>
            </dd>
            <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-salvia" style={{ width: `${pct(d.value, stats.groups)}%` }} />
            </div>
          </div>
        ))}
      </dl>

      <section aria-labelledby="recent-title" className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="recent-title" className="font-heading text-2xl leading-tight font-medium">
            {t.recent}
          </h2>
          {stats.messages > 0 && (
            <Link href={`/panel/${slug}/mensajes`} className="-my-2 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4">
              {stats.messages} {t.wallPreview}
            </Link>
          )}
        </div>
        {!recent.length ? (
          <p className="rounded-lg border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{t.noRecent}</p>
        ) : (
          <ul className="-mx-4 divide-y border-y bg-card sm:mx-0 sm:rounded-lg sm:border">
            {recent.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/panel/${slug}/invitados/${g.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/50 active:bg-secondary/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{g.display_name}</span>
                    {g.status === "confirmado" && <span className="nums text-sm text-muted-foreground">{getMessages().panel.guests.going(g.attending_count)}</span>}
                  </span>
                  <RsvpStatusBadge status={g.status} />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
