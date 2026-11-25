import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WeddingStatusBadge } from "@/components/shared/status-badge";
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
  const [rows, catalog] = await withUser(user.id, (tx) => Promise.all([listWeddings(tx, filters), loadCatalog(tx)]));
  const c = t.admin.overview.columns;
  const f = t.admin.overview.filters;
  const select = "h-10 rounded-md border bg-background px-3 text-sm";

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl font-medium">{t.admin.overview.title}</h1>
          <p className="text-muted-foreground">{t.admin.overview.count(rows.length)}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/demos">{t.admin.nav.demos}</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/bodas/nueva">{t.admin.nav.newWedding}</Link>
          </Button>
        </div>
      </header>

      <form className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(5,1fr)_auto]" role="search">
        <input name="q" defaultValue={filters.q} placeholder={f.search} aria-label={f.search} className={`${select} min-w-0`} />
        <select name="estado" defaultValue={filters.status ?? ""} aria-label={f.status} className={select}>
          <option value="">{f.status}: {f.all}</option>
          {WEDDING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.weddingStatus[s]}
            </option>
          ))}
        </select>
        <select name="paquete" defaultValue={filters.plan ?? ""} aria-label={f.plan} className={select}>
          <option value="">{f.plan}: {f.all}</option>
          {catalog.plans.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
        <select name="pais" defaultValue={filters.country ?? ""} aria-label={f.country} className={select}>
          <option value="">{f.country}: {f.all}</option>
          {catalog.countries.map((co) => (
            <option key={co.country_code} value={co.country_code}>
              {co.name}
            </option>
          ))}
        </select>
        <input type="month" name="desde" defaultValue={filters.from} aria-label={f.from} title={f.from} className={select} />
        <input type="month" name="hasta" defaultValue={filters.to} aria-label={f.to} title={f.to} className={select} />
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground">
            <input type="checkbox" name="demos" value="0" defaultChecked={filters.demos === "excluir"} />
            {f.hideDemos}
          </label>
          <Button type="submit" size="sm">
            {f.apply}
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/admin">{f.clear}</Link>
          </Button>
        </div>
      </form>

      {!rows.length ? (
        <p className="text-muted-foreground">{t.common.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">{c.couple}</th>
                <th className="px-4 py-3 font-medium">{c.date}</th>
                <th className="px-4 py-3 font-medium">{c.country}</th>
                <th className="px-4 py-3 font-medium">{c.plan}</th>
                <th className="px-4 py-3 font-medium">{c.guests}</th>
                <th className="px-4 py-3 font-medium">{c.confirmed}</th>
                <th className="px-4 py-3 font-medium">{c.responsible}</th>
                <th className="px-4 py-3 font-medium">{c.status}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id} className="border-t hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/bodas/${w.id}`} className="font-medium hover:underline">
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
                  <td className="px-4 py-3 tabular-nums">{w.groups}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {w.people_confirmed}/{w.seats}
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
