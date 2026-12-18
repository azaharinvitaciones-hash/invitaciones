import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { listChangeRequests } from "@/lib/panel/repo";
import { RequestsTable } from "@/components/admin/requests-table";
import { withLabels } from "@/lib/panel/labels";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";

// Depende de la sesión: siempre por request.
export const instant = false;

const t = getMessages().admin.requests;
export const metadata: Metadata = { title: t.title };

/** Bandeja global de solicitudes de las parejas (solo las bodas que el staff gestiona, por RLS). */
export default async function AdminRequestsPage({ searchParams }: PageProps<"/admin/solicitudes">) {
  const { todas } = await searchParams;
  const all = todas === "1";
  const user = await requireStaff();
  const rows = await withUser(user.id, (tx) => listChangeRequests(tx, undefined, !all));
  const seg = (active: boolean) =>
    cn(
      "inline-flex h-8 items-center rounded-md px-3 text-sm transition-colors",
      active ? "bg-card font-medium text-foreground shadow-[0_1px_2px_rgb(31_39_28/0.12)]" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <section className="space-y-6">
      <PageHeader
        title={t.title}
        description="Lo que las parejas piden cambiar desde su panel. Asígnate una y márcala al resolverla."
        actions={
          <nav aria-label="Filtrar solicitudes" className="inline-flex rounded-lg bg-secondary p-1">
            <Link href="/admin/solicitudes" aria-current={!all ? "page" : undefined} className={seg(!all)}>
              {t.onlyOpen}
            </Link>
            <Link href="/admin/solicitudes?todas=1" aria-current={all ? "page" : undefined} className={seg(all)}>
              {t.all}
            </Link>
          </nav>
        }
      />
      <RequestsTable rows={withLabels(rows)} showWedding />
    </section>
  );
}
