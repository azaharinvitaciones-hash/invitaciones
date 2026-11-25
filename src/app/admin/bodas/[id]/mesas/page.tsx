import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { TablesEditor } from "./tables";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function TablesPage({ params }: PageProps<"/admin/bodas/[id]/mesas">) {
  const { id } = await params;
  const user = await requireStaff();
  const d = await withUser(user.id, async (tx) => ({
    features: (await tx.query<{ features: Record<string, unknown> }>(`select features from public.weddings where id = $1`, [id]))[0]?.features ?? {},
    tables: await tx.query<{ id: string; name: string; capacity: number | null }>(`select id, name, capacity from public.seating_tables where wedding_id = $1 order by sort, name`, [id]),
    groups: await tx.query<{ id: string; display_name: string; table_id: string | null; status: string; attending_count: number; seats_allocated: number }>(
      `select g.id, g.display_name, g.table_id, r.status::text, r.attending_count, g.seats_allocated
       from public.guest_groups g join public.rsvps r on r.group_id = g.id where g.wedding_id = $1 order by g.seq`,
      [id],
    ),
  }));
  const enabled = d.features.tables === true;
  return (
    <div className="space-y-4">
      {!enabled && <p className="rounded-lg bg-muted p-3 text-sm">Mesas e itinerario están incluidos en Concierge.</p>}
      <TablesEditor weddingId={id} tables={d.tables} groups={d.groups} disabled={!enabled} />
    </div>
  );
}
