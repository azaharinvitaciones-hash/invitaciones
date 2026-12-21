import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { getWedding, listGroups } from "@/lib/weddings/repo";
import { GuestsManager } from "./guests-manager";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function GuestsPage({ params }: PageProps<"/admin/bodas/[id]/invitados">) {
  const { id } = await params;
  const user = await requireStaff();
  const { groups, country } = await withUser(user.id, async (tx) => ({
    groups: await listGroups(tx, id),
    country: (await getWedding(tx, id))?.country_code ?? "",
  }));
  return (
    <GuestsManager
      weddingId={id}
      country={country}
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
        consent: g.wa_consent_at !== null,
        opted_out: g.opted_out_at !== null,
        url: `${siteUrl}/i/${g.token}`,
      }))}
    />
  );
}
