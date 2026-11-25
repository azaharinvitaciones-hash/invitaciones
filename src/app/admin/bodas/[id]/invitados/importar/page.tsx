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
  const { w, keys, countryName } = await withUser(user.id, async (tx) => {
    const w = (await getWedding(tx, id))!;
    const [c] = await tx.query<{ name: string }>(`select name from public.country_settings where country_code = $1`, [w.country_code]);
    return { w, keys: await existingKeys(tx, id), countryName: c?.name ?? w.country_code };
  });
  return (
    <Importer
      weddingId={id}
      country={w.country_code as CountryCode}
      countryName={countryName}
      existingPhones={keys.phones}
      existingNames={keys.names}
    />
  );
}
