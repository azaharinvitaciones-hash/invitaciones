import { getSessionUser } from "@/lib/auth/session";
import { buildImportTemplate } from "@/lib/import/parse";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role === "client") return new Response(null, { status: 403 });
  const file = await buildImportTemplate();
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-invitados.xlsx"',
    },
  });
}
