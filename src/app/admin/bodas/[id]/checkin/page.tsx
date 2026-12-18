import QRCode from "qrcode";
import { Card, CardContent } from "@/components/ui/card";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { isSupabaseConfigured } from "@/lib/env";
import { PinSetter } from "./checkin-admin";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function CheckinAdminPage({ params }: PageProps<"/admin/bodas/[id]/checkin">) {
  const { id } = await params;
  const user = await requireStaff();
  const d = await withUser(user.id, async (tx) => {
    const [w] = await tx.query<{ checkin_code: string; features: Record<string, unknown>; timezone: string }>(
      `select checkin_code, features, timezone from public.weddings where id = $1`,
      [id],
    );
    const [s] = await tx.query<{ has_pin: boolean }>(`select checkin_pin_hash is not null as has_pin from public.wedding_secrets where wedding_id = $1`, [id]);
    const [totals] = await tx.query<{ arrived: number; groups: number; confirmed: number }>(
      `select coalesce((select sum(people_count) from public.checkins where wedding_id = $1), 0)::int as arrived,
              (select count(distinct group_id) from public.checkins where wedding_id = $1)::int as groups,
              coalesce((select sum(attending_count) from public.rsvps where wedding_id = $1), 0)::int as confirmed`,
      [id],
    );
    const recent = await tx.query<{ display_name: string; people_count: number; checked_in_at: Date }>(
      `select g.display_name, c.people_count, c.checked_in_at from public.checkins c join public.guest_groups g on g.id = c.group_id
       where c.wedding_id = $1 order by c.checked_in_at desc limit 30`,
      [id],
    );
    return { w: w!, hasPin: Boolean(s?.has_pin), totals: totals!, recent };
  });
  const enabled = d.w.features.qr_checkin === true;
  const url = `${siteUrl}/checkin/${d.w.checkin_code}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1 });
  const fmt = new Intl.DateTimeFormat("es", { timeStyle: "short", hour12: true, timeZone: d.w.timezone });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <LiveRefresh weddingId={id} realtime={isSupabaseConfigured} />
      <div className="space-y-4">
        <h2 className="font-heading text-2xl leading-tight font-medium">Check-in el día del evento</h2>
        {!enabled && <p className="rounded-lg bg-muted p-3 text-sm">El check-in con QR está incluido desde Control Total.</p>}
        <div className="grid grid-cols-3 gap-3">
          {[
            ["Personas que llegaron", d.totals.arrived],
            ["Confirmadas", d.totals.confirmed],
            ["Invitaciones registradas", d.totals.groups],
          ].map(([l, v]) => (
            <Card key={String(l)}>
              <CardContent className="py-4">
                <p className="text-sm text-muted-foreground">{l}</p>
                <p className="font-heading text-4xl tabular-nums">{v}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="space-y-3 py-5">
            <p className="font-medium">PIN para el personal del salón</p>
            <p className="text-sm text-muted-foreground">{d.hasPin ? "Ya hay un PIN configurado. Puedes cambiarlo." : "Todavía no hay PIN. Sin PIN nadie puede entrar al check-in."}</p>
            <PinSetter weddingId={id} hasPin={d.hasPin} />
          </CardContent>
        </Card>
        <section>
          <h3 className="mb-2 font-medium">Últimas llegadas</h3>
          {!d.recent.length ? (
            <p className="text-sm text-muted-foreground">Aún no hay llegadas.</p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card text-sm">
              {d.recent.map((r, i) => (
                <li key={i} className="flex justify-between px-4 py-2">
                  <span>
                    {r.display_name} · {r.people_count}
                  </span>
                  <span className="text-muted-foreground">{fmt.format(new Date(r.checked_in_at))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <Card>
        <CardContent className="space-y-3 py-5 text-center">
          <p className="font-medium">Enlace del check-in</p>
          <div className="mx-auto w-48" role="img" aria-label="QR del enlace de check-in" dangerouslySetInnerHTML={{ __html: qr }} />
          <code className="block break-all rounded bg-muted p-2 text-xs">{url}</code>
          <p className="text-xs text-muted-foreground">Compártelo con el personal del salón junto con el PIN.</p>
        </CardContent>
      </Card>
    </div>
  );
}
