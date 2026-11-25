import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { AUDIT_ENTITIES, AuditList, loadAudit } from "@/components/admin/audit-list";
import { cn } from "@/lib/utils";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function WeddingAuditPage({ params, searchParams }: PageProps<"/admin/bodas/[id]/auditoria">) {
  const { id } = await params;
  const { e } = await searchParams;
  const entity = typeof e === "string" ? e : undefined;
  const user = await requireStaff();
  const { rows, tz } = await withUser(user.id, async (tx) => ({
    rows: await loadAudit(tx, { weddingId: id, entity }),
    tz: (await tx.query<{ timezone: string }>(`select timezone from public.weddings where id = $1`, [id]))[0]?.timezone,
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="?" className={cn("rounded-full border px-3 py-1", !entity && "border-primary bg-primary text-primary-foreground")}>
          Todo
        </Link>
        {AUDIT_ENTITIES.slice(0, 8).map(([k, label]) => (
          <Link key={k} href={`?e=${k}`} className={cn("rounded-full border px-3 py-1", entity === k && "border-primary bg-primary text-primary-foreground")}>
            {label}
          </Link>
        ))}
      </div>
      <AuditList rows={rows} timezone={tz} />
    </div>
  );
}
