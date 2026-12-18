import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { loadPanel } from "@/lib/panel/context";
import { getPanelStats, listPanelGroups } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { daysFromNow } from "@/lib/dates";
import { formatShortDate } from "@/invitation/format";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

/** Resumen en tiempo real: lo primero que ve la pareja. */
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

  const tiles = [
    { label: t.sent, value: stats.sent, of: stats.groups },
    { label: t.opened, value: stats.opened, of: stats.groups },
    { label: t.confirmed, value: stats.confirmed_groups, dot: "bg-success" },
    { label: t.declined, value: stats.declined_groups, dot: "bg-destructive/70" },
    { label: t.pending, value: stats.pending_groups, dot: "bg-warning" },
  ];

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <CardContent className="space-y-4 py-6">
          <p className="text-sm text-muted-foreground">{t.people}</p>
          <p className="nums font-heading text-6xl font-medium" data-testid="people-confirmed">
            {stats.people_confirmed} <span className="font-sans text-base text-muted-foreground">{t.ofSeats(stats.seats)}</span>
          </p>
          <div
            className="h-3 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={t.people}
            aria-valuemin={0}
            aria-valuemax={stats.seats}
            aria-valuenow={stats.people_confirmed}
          >
            <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${pct(stats.people_confirmed, stats.seats)}%` }} />
          </div>
        </CardContent>
      </Card>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-5">
        {tiles.map((x, i) => (
          <div key={x.label} className={`flex flex-col justify-between gap-3 bg-card p-4 ${i === tiles.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              {"dot" in x && <span aria-hidden className={`size-2 shrink-0 rounded-full ${x.dot}`} />}
              {x.label}
            </dt>
            <dd className="nums font-heading text-4xl leading-none font-medium">
              {x.value}
              {"of" in x && x.of !== undefined && <span className="font-sans text-sm text-muted-foreground"> / {x.of}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <Card>
        <CardContent className="space-y-3 py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{t.responses}</p>
            <p className="text-sm text-muted-foreground">{t.deadline(formatShortDate(new Date(deadline).toISOString(), wedding.timezone), deadlineDays)}</p>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={t.responded(responded, stats.groups)}>
            <div className="h-full bg-success" style={{ width: `${pct(stats.confirmed_groups, stats.groups)}%` }} />
            <div className="h-full bg-destructive/60" style={{ width: `${pct(stats.declined_groups, stats.groups)}%` }} />
          </div>
          <p className="text-sm">{t.responded(responded, stats.groups)}</p>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-2xl leading-tight font-medium">{t.recent}</h2>
          {stats.messages > 0 && (
            <Link href={`/panel/${slug}/mensajes`} className="text-sm underline underline-offset-4">
              {stats.messages} {t.wallPreview}
            </Link>
          )}
        </div>
        {!recent.length ? (
          <p className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{t.noRecent}</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {recent.map((g) => (
              <li key={g.id}>
                <Link href={`/panel/${slug}/invitados/${g.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50">
                  <span>
                    <span className="font-medium">{g.display_name}</span>
                    {g.status === "confirmado" && <span className="text-sm text-muted-foreground"> · {g.attending_count}</span>}
                  </span>
                  <RsvpStatusBadge status={g.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
