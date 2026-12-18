import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { demoToken, getWedding } from "@/lib/weddings/repo";
import { siteUrl } from "@/lib/env";
import { getMessages } from "@/i18n";
import { ClientEditSwitch, MembersPanel, StatusSelect } from "@/components/admin/wedding-controls";
import { DemoShare } from "@/components/admin/demo-share";
import { AnonymizeGuests } from "@/components/admin/anonymize";

// Depende de la sesión: siempre por request.
export const instant = false;

type Stats = { groups: number; seats: number; people_confirmed: number; pending_groups: number };
type Member = { user_id: string; email: string | null; full_name: string | null };

export default async function WeddingSummaryPage({ params }: PageProps<"/admin/bodas/[id]">) {
  const { id } = await params;
  const user = await requireStaff();
  const data = await withUser(user.id, async (tx) => {
    const w = await getWedding(tx, id);
    const [stats] = await tx.query<Stats>(`select groups, seats, people_confirmed, pending_groups from public.wedding_guest_stats where wedding_id = $1`, [id]);
    const members = await tx.query<Member>(
      `select m.user_id, p.email, p.full_name from public.wedding_members m join public.profiles p on p.id = m.user_id
       where m.wedding_id = $1 and m.member_role = 'client' order by m.invited_at`,
      [id],
    );
    const token = w?.is_demo ? await demoToken(tx, id) : null;
    return { w: w!, stats, members, token };
  });
  const { w, stats, members, token } = data;
  const t = getMessages().admin.wedding;
  const fmt = (d: Date | null) =>
    d ? new Intl.DateTimeFormat("es", { dateStyle: "long", timeZone: w.timezone }).format(new Date(d)) : "—";

  const cards = [
    { label: t.stats.groups, value: stats?.groups ?? 0 },
    { label: t.stats.seats, value: stats?.seats ?? 0 },
    { label: t.stats.confirmed, value: stats?.people_confirmed ?? 0 },
    { label: t.stats.pending, value: stats?.pending_groups ?? 0 },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {w.is_demo && (
          <Card className="border-warning/50 bg-warning/10">
            <CardContent className="space-y-4 py-5">
              <p>{t.demoNotice}</p>
              {token && <DemoShare url={`${siteUrl}/i/${token}`} names={w.title} phone={w.lead_phone} />}
              <Button asChild>
                <Link href={`/admin/bodas/nueva?demo=${w.id}`}>{t.convert}</Link>
              </Button>
            </CardContent>
          </Card>
        )}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="flex flex-col justify-between gap-3 bg-card p-4">
              <dt className="text-sm text-muted-foreground">{c.label}</dt>
              <dd className="nums font-heading text-4xl leading-none font-medium">{c.value}</dd>
            </div>
          ))}
        </dl>
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5">
            <p className="font-medium">{getMessages().panel.finalList.title}</p>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline">
                <a href={`/api/bodas/${w.id}/lista-final/xlsx`}>Excel</a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={`/api/bodas/${w.id}/lista-final/pdf`}>PDF</a>
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t.details}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-muted-foreground">{t.plan}</dt>
              <dd>{w.plan_name ?? "—"}</dd>
              <dt className="text-muted-foreground">{t.deadline}</dt>
              <dd>{fmt(w.rsvp_deadline)}</dd>
              <dt className="text-muted-foreground">{t.online}</dt>
              <dd>{fmt(w.online_until)}</dd>
              <dt className="text-muted-foreground">{t.responsible}</dt>
              <dd>{w.responsible_name ?? "—"}</dd>
            </dl>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-6">
        {!w.is_demo && (
          <Card>
            <CardHeader>
              <CardTitle>{t.status}</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusSelect weddingId={w.id} status={w.status} />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>{t.members}</CardTitle>
          </CardHeader>
          <CardContent>
            <MembersPanel weddingId={w.id} members={members} max={Number(w.features.max_client_users ?? 2)} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between gap-4 py-5">
            <div>
              <p className="text-sm font-medium">{t.clientEdit}</p>
              <p className="text-xs text-muted-foreground">{t.clientEditHint}</p>
            </div>
            <ClientEditSwitch weddingId={w.id} value={w.client_can_edit_guests} disabled={user.role !== "super_admin"} />
          </CardContent>
        </Card>
        {user.role === "super_admin" && (
          <Card className="border-destructive/30">
            <CardContent className="py-5">
              <AnonymizeGuests weddingId={w.id} />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
