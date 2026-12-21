import { loadPanel } from "@/lib/panel/context";
import { listPanelGroups } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { RequestChangeButton } from "@/components/panel/request-change";
import { ClientGroupDialog } from "@/components/panel/client-group-dialog";
import { GuestList } from "./guest-list";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function PanelGuestsPage({ params, searchParams }: PageProps<"/panel/[slug]/invitados">) {
  const { slug } = await params;
  const { estado } = await searchParams;
  const initialStatus = estado === "confirmado" || estado === "pendiente" || estado === "rechazado" ? estado : "";
  const { user, wedding } = await loadPanel(slug);
  const groups = await withUser(user.id, (tx) => listPanelGroups(tx, wedding.id));
  const t = getMessages().panel.guests;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="max-w-xl text-sm text-muted-foreground">
          {wedding.client_can_edit_guests ? "Puedes agregar invitaciones tú mismo o pedirnos que lo hagamos por ti." : t.readOnly}
        </p>
        <div className="flex w-full gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
          {wedding.client_can_edit_guests && <ClientGroupDialog weddingId={wedding.id} country={wedding.country_code} />}
          <RequestChangeButton weddingId={wedding.id} defaultType="agregar_invitados" />
        </div>
      </div>
      <GuestList key={initialStatus} slug={slug} groups={groups} initialStatus={initialStatus} />
    </div>
  );
}
