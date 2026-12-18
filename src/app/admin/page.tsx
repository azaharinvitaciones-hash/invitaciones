import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WeddingStatusBadge } from "@/components/shared/status-badge";
import { EmptyState, PageHeader, nativeSelect } from "@/components/admin/page-header";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { loadCatalog } from "@/lib/admin/catalog";
import { listWeddings, type WeddingFilters } from "@/lib/weddings/repo";
import { WEDDING_STATUSES } from "@/lib/weddings/schemas";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

const t = getMessages();
export const metadata: Metadata = { title: t.admin.overview.title };

const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export default async function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  const user = await requireStaff();
  const sp = await searchParams;
  const filters: WeddingFilters = {
    q: str(sp.q),
    status: str(sp.estado),
    plan: str(sp.paquete),
    country: str(sp.pais),
    from: str(sp.desde),
    to: str(sp.hasta),
    demos: sp.demos === "0" ? "excluir" : undefined,
  };
  const filtered = Object.values(filters).some(Boolean);
  const [rows, catalog] = await withUser(user.id, (tx) => Promise.all([listWeddings(tx, filters), loadCatalog(tx)]));
  const c = t.admin.overview.columns;
  const f = t.admin.overview.filters;
  const field = "space-y-1 text-xs text-muted-foreground";

  return (
    <section className="space-y-6">
      <PageHeader
        title={t.admin.overview.title}
        description={t.admin.overview.count(rows.length)}
      />

      <form role="search" className="space-y-3 rounded-xl border bg-card p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder={f.search}
            aria-label={f.search}
            className={`${nativeSelect} h-10 pl-9`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <label className={field}>
            <span>{f.status}</span>
            <select name="estado" defaultValue={filters.status ?? ""} className={nativeSelect}>
              <option value="">{f.all}</option>
              {WEDDING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t.weddingStatus[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            <span>{f.plan}</span>
            <select name="paquete" defaultValue={filters.plan ?? ""} className={nativeSelect}>
              <option value="">{f.all}</option>
              {catalog.plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            <span>{f.country}</span>
            <select name="pais" defaultValue={filters.country ?? ""} className={nativeSelect}>
              <option value="">{f.all}</option>
              {catalog.countries.map((co) => (
                <option key={co.country_code} value={co.country_code}>
                  {co.name}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            <span>{f.from}</span>
            <input type="month" name="desde" defaultValue={filters.from} className={nativeSelect} />
          </label>
          <label className={field}>
            <span>{f.to}</span>
            <input type="month" name="hasta" defaultValue={filters.to} className={nativeSelect} />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="demos" value="0" defaultChecked={filters.demos === "excluir"} />
            {f.hideDemos}
          </label>
          <div className="flex gap-2">
            {filtered && (
              <Button asChild variant="ghost">
                <Link href="/admin">{f.clear}</Link>
              </Button>
            )}
            <Button type="submit">{f.apply}</Button>
          </div>
        </div>
      </form>

      {!rows.length ? (
        filtered ? (
          <EmptyState
            title="Ninguna boda coincide"
            action={
              <Button asChild variant="outline">
                <Link href="/admin">{f.clear}</Link>
              </Button>
            }
          >
            Prueba con menos filtros o con otro nombre.
          </EmptyState>
        ) : (
          <EmptyState
            title="Todavía no hay bodas"
            action={
              <>
                <Button asChild variant="outline">
                  <Link href="/admin/demos">Crear una demo</Link>
                </Button>
                <Button asChild>
                  <Link href="/admin/bodas/nueva">{t.admin.nav.newWedding}</Link>
                </Button>
              </>
            }
          >
            Cuando una pareja compre, créala aquí. Para mostrarle cómo se ve antes de pagar, usa una demo.
          </EmptyState>
        )
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b bg-secondary/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">{c.couple}</th>
                <th className="px-4 py-2.5 font-medium">{c.date}</th>
                <th className="px-4 py-2.5 font-medium">{c.country}</th>
                <th className="px-4 py-2.5 font-medium">{c.plan}</th>
                <th className="px-4 py-2.5 text-right font-medium">{c.guests}</th>
                <th className="px-4 py-2.5 text-right font-medium">{c.confirmed}</th>
                <th className="px-4 py-2.5 font-medium">{c.responsible}</th>
                <th className="px-4 py-2.5 font-medium">{c.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((w) => (
                <tr key={w.id} className="relative transition-colors hover:bg-secondary/40">
                  <td className="px-4 py-3">
                    {/* El enlace cubre toda la fila: se puede hacer clic en cualquier celda */}
                    <Link href={`/admin/bodas/${w.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
                      {w.title}
                    </Link>
                    {w.is_demo && (
                      <Badge variant="outline" className="ml-2">
                        {t.admin.overview.demoBadge}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: w.timezone }).format(new Date(w.event_at))}
                  </td>
                  <td className="px-4 py-3">{w.country_code}</td>
                  <td className="px-4 py-3">{w.plan_name ?? "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{w.groups}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {w.people_confirmed}
                    <span className="text-muted-foreground">/{w.seats}</span>
                  </td>
                  <td className="px-4 py-3">{w.responsible_name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <WeddingStatusBadge status={w.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
