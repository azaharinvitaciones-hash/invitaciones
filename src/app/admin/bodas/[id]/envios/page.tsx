import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { customMessageContext, listTemplates, sendStatus } from "@/lib/whatsapp/queue";
import { ProviderBanner } from "@/components/admin/provider-banner";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { isSupabaseConfigured } from "@/lib/env";
import { Sends } from "./sends";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function SendsPage({ params }: PageProps<"/admin/bodas/[id]/envios">) {
  const { id } = await params;
  const user = await requireStaff();
  const { rows, templates, tz, custom } = await withUser(user.id, async (tx) => ({
    rows: await sendStatus(tx, id),
    templates: await listTemplates(tx),
    custom: await customMessageContext(tx, id),
    tz: (await tx.query<{ timezone: string }>(`select timezone from public.weddings where id = $1`, [id]))[0]?.timezone ?? "UTC",
  }));
  return (
    <div className="space-y-4">
      <ProviderBanner />
      <LiveRefresh weddingId={id} realtime={isSupabaseConfigured} />
      <Sends
        weddingId={id}
        templates={templates}
        custom={custom}
        // Fechas formateadas en el servidor: el Intl del navegador puede diferir y romper la hidratación.
        rows={rows.map((r) => ({
          ...r,
          last_at_label: r.last_at
            ? new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "short", hour12: true, timeZone: tz }).format(new Date(r.last_at))
            : null,
        }))}
      />
    </div>
  );
}
