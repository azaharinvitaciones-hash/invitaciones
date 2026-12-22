import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { listUnassigned } from "@/lib/whatsapp/unassigned";
import { PageHeader } from "@/components/admin/page-header";
import { getMessages } from "@/i18n";
import { UnassignedList } from "./unassigned-list";

// Depende de la sesión: siempre por request.
export const instant = false;

const t = getMessages().admin.unassigned;
export const metadata: Metadata = { title: t.title };

/** Mensajes de WhatsApp que no se pudieron asociar a ningún invitado. */
export default async function UnassignedPage() {
  const user = await requireStaff();
  const rows = await withUser(user.id, (tx) => listUnassigned(tx));
  const fmt = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: "America/Bogota" });
  return (
    <section className="space-y-6">
      <PageHeader title={t.title} description={t.description} />
      <UnassignedList rows={rows.map((r) => ({ ...r, received_label: fmt.format(new Date(r.received_at)) }))} />
    </section>
  );
}
