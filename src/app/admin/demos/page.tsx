import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { loadCatalog } from "@/lib/admin/catalog";
import { listWeddings } from "@/lib/weddings/repo";
import { getMessages } from "@/i18n";
import { EmptyState, PageHeader, SectionTitle } from "@/components/admin/page-header";
import { DemoForm } from "./demo-form";

// Depende de la sesión: siempre por request.
export const instant = false;

const t = getMessages().admin.demos;
export const metadata: Metadata = { title: t.title };

export default async function DemosPage() {
  const user = await requireStaff();
  const { catalog, demos } = await withUser(user.id, async (tx) => ({
    catalog: await loadCatalog(tx),
    demos: await listWeddings(tx, { demos: "solo" }),
  }));
  const now = new Date();
  const recent = [...demos].sort((a, b) => +new Date(b.demo_expires_at ?? 0) - +new Date(a.demo_expires_at ?? 0)).slice(0, 30);
  return (
    <section className="space-y-8">
      <PageHeader title={t.title} description={t.subtitle} />
      <DemoForm templates={catalog.templates} countries={catalog.countries} />
      <div className="space-y-3">
        <SectionTitle>{t.list}</SectionTitle>
        {!recent.length ? (
          <EmptyState title={t.empty}>Las demos que crees aparecen aquí con su fecha de caducidad, listas para convertir en boda.</EmptyState>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {recent.map((d) => {
              const expires = d.demo_expires_at ? new Date(d.demo_expires_at) : null;
              const expired = expires ? expires < now : false;
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <Link href={`/admin/bodas/${d.id}`} className="font-medium hover:underline">
                    {d.title}
                  </Link>
                  <span className={expired ? "text-destructive" : "text-muted-foreground"}>
                    {expired ? t.expired : expires ? t.expires(new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(expires)) : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
