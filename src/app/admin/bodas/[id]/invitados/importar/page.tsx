import type { CountryCode } from "libphonenumber-js";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { existingKeys, getWedding } from "@/lib/weddings/repo";
import { Importer } from "./importer";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function ImportPage({ params }: PageProps<"/admin/bodas/[id]/invitados/importar">) {
  const { id } = await params;
  const user = await requireStaff();
  const { w, keys } = await withUser(user.id, async (tx) => ({ w: (await getWedding(tx, id))!, keys: await existingKeys(tx, id) }));
  return (
    <Importer
      weddingId={id}
      country={w.country_code as CountryCode}
      existingPhones={keys.phones}
      existingNames={keys.names}
    />
  );
}
