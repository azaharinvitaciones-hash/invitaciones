import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { listGroups } from "@/lib/weddings/repo";
import { GuestsManager } from "./guests-manager";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function GuestsPage({ params }: PageProps<"/admin/bodas/[id]/invitados">) {
  const { id } = await params;
  const user = await requireStaff();
  const groups = await withUser(user.id, (tx) => listGroups(tx, id));
  return (
    <GuestsManager
      weddingId={id}
      groups={groups.map((g) => ({
        id: g.id,
        display_name: g.display_name,
        phone_e164: g.phone_e164,
        email: g.email,
        seats_allocated: g.seats_allocated,
        tags: g.tags,
        language: g.language,
        internal_notes: g.internal_notes,
        status: g.status,
        attending_count: g.attending_count,
        people: g.people,
        url: `${siteUrl}/i/${g.token}`,
      }))}
    />
  );
}
