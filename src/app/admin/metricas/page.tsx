import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { EmptyState, PageHeader, SectionTitle } from "@/components/admin/page-header";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Métricas" };

type Count = { label: string; n: number; rate?: number | null };

/**
 * Métricas globales. Cada usuario del staff ve solo sus bodas (RLS); el super admin, todas e ingresos.
 * Forma: números titulares en tarjetas; conteos por categoría en barras horizontales de UNA serie
 * (un solo color, valor y etiqueta en texto); detalle por boda en tabla.
 */
export default async function MetricsPage() {
  const user = await requireStaff();
  const isAdmin = user.role === "super_admin";
  const t = getMessages();
  const d = await withUser(user.id, async (tx) => {
    const [head] = await tx.query<{ active: number; people: number; sent: number; rate: number | null; demos30: number; converted30: number }>(
      `select
         (select count(*) from public.weddings where not is_demo and status not in ('evento_pasado', 'archivada'))::int as active,
         (select coalesce(sum(s.people_confirmed), 0) from public.wedding_guest_stats s join public.weddings w on w.id = s.wedding_id where not w.is_demo)::int as people,
         (select count(*) from public.messages m join public.weddings w on w.id = m.wedding_id where not w.is_demo and m.direction = 'saliente' and m.status not in ('en_cola', 'fallido') and not m.simulated)::int as sent,
         (select round(100.0 * sum(s.confirmed_groups + s.declined_groups) / nullif(sum(s.groups), 0)) from public.wedding_guest_stats s join public.weddings w on w.id = s.wedding_id where not w.is_demo)::int as rate,
         (select count(*) from public.weddings where (is_demo or converted_from_demo_at is not null) and created_at > now() - interval '30 days')::int as demos30,
         (select count(*) from public.weddings where converted_from_demo_at > now() - interval '30 days')::int as converted30`,
    );
    const byStatus = await tx.query<Count>(
      `select status::text as label, count(*)::int as n from public.weddings where not is_demo group by status order by min(array_position(enum_range(null::public.wedding_status), status))`,
    );
    const byCountry = await tx.query<Count>(
      `select c.name as label, count(*)::int as n,
              round(100.0 * sum(coalesce(s.confirmed_groups + s.declined_groups, 0)) / nullif(sum(s.groups), 0))::int as rate
       from public.weddings w join public.country_settings c on c.country_code = w.country_code
       left join public.wedding_guest_stats s on s.wedding_id = w.id
       where not w.is_demo group by c.name order by n desc`,
    );
    const byPlan = await tx.query<Count>(
      `select coalesce(p.name, 'Sin paquete') as label, count(*)::int as n,
              round(100.0 * sum(coalesce(s.confirmed_groups + s.declined_groups, 0)) / nullif(sum(s.groups), 0))::int as rate
       from public.weddings w left join public.plans p on p.id = w.plan_id
       left join public.wedding_guest_stats s on s.wedding_id = w.id
       where not w.is_demo group by p.name, p.sort order by p.sort nulls last`,
    );
    const perWedding = await tx.query<{ id: string; title: string; event_at: Date; groups: number; sent: number; responded: number; people: number }>(
      `select w.id, coalesce(w.display_title, w.partner_1_name) as title, w.event_at,
              coalesce(s.groups, 0) as groups, coalesce(s.sent, 0) as sent,
              coalesce(s.confirmed_groups + s.declined_groups, 0) as responded, coalesce(s.people_confirmed, 0) as people
       from public.weddings w left join public.wedding_guest_stats s on s.wedding_id = w.id
       where not w.is_demo and w.status not in ('archivada')
       order by w.event_at limit 100`,
    );
    const revenue = isAdmin
      ? await tx.query<Count>(
          `select to_char(date_trunc('month', coalesce(paid_at, created_at)), 'YYYY-MM') as label, round(sum(amount_usd))::int as n
           from public.wedding_payments where status in ('pagado', 'parcial')
           group by 1 order by 1 desc limit 12`,
        )
      : [];
    return { head: head!, byStatus, byCountry, byPlan, perWedding, revenue };
  });

  const tiles = [
    { label: "Bodas activas", value: d.head.active },
    { label: "Personas confirmadas", value: d.head.people },
    { label: "Mensajes enviados", value: d.head.sent },
    { label: "Tasa de respuesta", value: d.head.rate === null ? "—" : `${d.head.rate}%` },
    { label: "Demos (30 días)", value: d.head.demos30 },
    { label: "Demos convertidas (30 días)", value: d.head.converted30 },
  ];
  const revenueTotal = d.revenue.reduce((s, r) => s + r.n, 0);

  return (
    <section className="space-y-8">
      <PageHeader
        title="Métricas"
        description={isAdmin ? "Todas las bodas, sin contar demos. Los ingresos solo los ves tú." : "Las bodas que tienes a cargo, sin contar demos."}
      />

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((x) => (
          <div key={x.label} className="flex flex-col justify-between gap-3 bg-card p-4">
            <dt className="text-sm text-muted-foreground">{x.label}</dt>
            <dd className="nums font-heading text-4xl leading-none font-medium">{x.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-3">
        <BarList title="Bodas por estado" rows={d.byStatus.map((r) => ({ ...r, label: t.weddingStatus[r.label as keyof typeof t.weddingStatus] ?? r.label }))} />
        <BarList title="Bodas por país" rows={d.byCountry} showRate />
        <BarList title="Bodas por paquete" rows={d.byPlan} showRate />
      </div>

      {isAdmin && (
        <BarList
          title={`Ingresos registrados (USD) · total US$${revenueTotal.toLocaleString("es")}`}
          rows={d.revenue}
          format={(n) => `US$${n.toLocaleString("es")}`}
          empty="Todavía no hay pagos registrados."
        />
      )}

      <section className="space-y-3">
        <SectionTitle>Envíos y confirmación por boda</SectionTitle>
        {!d.perWedding.length ? (
          <EmptyState title="Sin bodas activas">Cuando haya bodas con invitados, verás aquí cuántas invitaciones salieron y cuántas respondieron.</EmptyState>
        ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b bg-secondary/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Boda</th>
                <th className="px-4 py-2 font-medium">Fecha</th>
                <th className="px-4 py-2 text-right font-medium">Invitaciones</th>
                <th className="px-4 py-2 text-right font-medium">Enviadas</th>
                <th className="px-4 py-2 text-right font-medium">Respondieron</th>
                <th className="px-4 py-2 text-right font-medium">Personas</th>
              </tr>
            </thead>
            <tbody>
              {d.perWedding.map((w) => {
                const rate = w.groups ? Math.round((100 * w.responded) / w.groups) : null;
                return (
                  <tr key={w.id} className="border-t transition-colors hover:bg-secondary/40">
                    <td className="px-4 py-2">
                      <Link href={`/admin/bodas/${w.id}`} className="hover:underline">
                        {w.title}
                      </Link>
                    </td>
                    <td className="px-4 py-2">{new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(w.event_at))}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{w.groups}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{w.sent}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {w.responded}
                      {rate !== null && <span className="text-muted-foreground"> ({rate}%)</span>}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{w.people}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>
    </section>
  );
}

/** Barras horizontales de una sola serie: un color (marca), valor y etiqueta en texto, tooltip por barra. */
function BarList({
  title,
  rows,
  showRate,
  format = (n) => String(n),
  empty = "Sin datos.",
}: {
  title: string;
  rows: Count[];
  showRate?: boolean;
  format?: (n: number) => string;
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <Card>
      <CardContent className="space-y-3 py-5">
        <h2 className="text-sm font-medium">{title}</h2>
        {!rows.length ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => {
              const tip = `${r.label}: ${format(r.n)}${showRate && r.rate != null ? ` · ${r.rate}% respondió` : ""}`;
              return (
                <li key={r.label} title={tip} className="group space-y-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span>{r.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {format(r.n)}
                      {showRate && r.rate != null && ` · ${r.rate}%`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-gold transition-opacity group-hover:opacity-80" style={{ width: `${(r.n / max) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
