import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { designRounds, listChangeRequests } from "@/lib/panel/repo";
import { RequestsTable } from "@/components/admin/requests-table";
import { withLabels } from "@/lib/panel/labels";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function WeddingRequestsPage({ params }: PageProps<"/admin/bodas/[id]/solicitudes">) {
  const { id } = await params;
  const user = await requireStaff();
  const { rows, rounds } = await withUser(user.id, async (tx) => ({
    rows: await listChangeRequests(tx, id),
    rounds: await designRounds(tx, id),
  }));
  const t = getMessages().admin.requests;
  return (
    <section className="space-y-4">
      <p className="text-sm">
        {t.rounds(rounds.used, rounds.included)}
        {rounds.used >= rounds.included && rounds.included > 0 && <span className="ml-2 text-destructive">{t.overLimit}</span>}
      </p>
      <RequestsTable rows={withLabels(rows)} showWedding={false} />
    </section>
  );
}
