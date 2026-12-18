import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { AuditList, loadAudit } from "@/components/admin/audit-list";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Auditoría" };

export default async function GlobalAuditPage() {
  const user = await requireSuperAdmin();
  const rows = await withUser(user.id, (tx) => loadAudit(tx, { limit: 300 }));
  return (
    <section className="space-y-6">
      <PageHeader title="Auditoría" description="Quién cambió qué y cuándo: invitados, respuestas, envíos y permisos. Los tokens y el PIN no se guardan." />
      <AuditList rows={rows} showWedding />
    </section>
  );
}
