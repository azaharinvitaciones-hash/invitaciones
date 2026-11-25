import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { listChangeRequests } from "@/lib/panel/repo";
import { RequestsTable } from "@/components/admin/requests-table";
import { withLabels } from "@/lib/panel/labels";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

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
  const pill = (active: boolean) => cn("rounded-full border px-3 py-1 text-sm", active && "border-primary bg-primary text-primary-foreground");
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-4xl font-medium">{t.title}</h1>
        <div className="flex gap-2">
          <Link href="/admin/solicitudes" className={pill(!all)}>
            {t.onlyOpen}
          </Link>
          <Link href="/admin/solicitudes?todas=1" className={pill(all)}>
            {t.all}
          </Link>
        </div>
      </div>
      <RequestsTable rows={withLabels(rows)} showWedding />
    </section>
  );
}
