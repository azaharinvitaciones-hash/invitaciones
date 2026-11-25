import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { AuditList, loadAudit } from "@/components/admin/audit-list";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Auditoría" };

export default async function GlobalAuditPage() {
  const user = await requireSuperAdmin();
  const rows = await withUser(user.id, (tx) => loadAudit(tx, { limit: 300 }));
  return (
    <section className="space-y-4">
      <h1 className="font-heading text-4xl font-medium">Auditoría</h1>
      <p className="text-muted-foreground">Quién cambió qué y cuándo: invitados, respuestas, envíos y permisos. Los tokens y el PIN no se guardan.</p>
      <AuditList rows={rows} showWedding />
    </section>
  );
}
