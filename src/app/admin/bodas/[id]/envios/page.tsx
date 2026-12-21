import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { customMessageContext, listTemplates, sendStatus } from "@/lib/whatsapp/queue";
import { ProviderBanner } from "@/components/admin/provider-banner";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { isSupabaseConfigured } from "@/lib/env";
import { formatShortDate } from "@/invitation/format";
import { sendMode, whatsappConfig } from "@/lib/whatsapp/config";
import { Sends } from "./sends";

// Depende de la sesión: siempre por request.
export const instant = false;
// Las acciones de esta página envían un lote antes de responder.
export const maxDuration = 60;

export default async function SendsPage({ params }: PageProps<"/admin/bodas/[id]/envios">) {
  const { id } = await params;
  const user = await requireStaff();
  const { rows, templates, wedding, custom } = await withUser(user.id, async (tx) => ({
    rows: await sendStatus(tx, id),
    templates: await listTemplates(tx),
    custom: await customMessageContext(tx, id),
    wedding: (await tx.query<{ timezone: string; event_at: Date }>(`select timezone, event_at from public.weddings where id = $1`, [id]))[0],
  }));
  const tz = wedding?.timezone ?? "UTC";
  return (
    <div className="space-y-4">
      <ProviderBanner />
      <LiveRefresh weddingId={id} realtime={isSupabaseConfigured} />
      <Sends
        weddingId={id}
        templates={templates}
        custom={custom}
        eventDate={wedding ? formatShortDate(new Date(wedding.event_at).toISOString(), tz, "es") : ""}
        live={sendMode() === "live"}
        dailyLimit={whatsappConfig().dailyLimit}
        canApprove={user.role === "super_admin"}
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
