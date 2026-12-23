import { loadPanel } from "@/lib/panel/context";
import { listPanelGroups } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { RequestChangeButton } from "@/components/panel/request-change";
import { ClientGroupDialog } from "@/components/panel/client-group-dialog";
import { PanelPageHeader } from "@/components/panel/page-header";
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
      <PanelPageHeader
        title={t.title}
        description={wedding.client_can_edit_guests ? t.canEdit : t.readOnly}
        action={
          <>
            {wedding.client_can_edit_guests && <ClientGroupDialog weddingId={wedding.id} country={wedding.country_code} />}
            <RequestChangeButton weddingId={wedding.id} defaultType="agregar_invitados" />
          </>
        }
      />
      <GuestList key={initialStatus} slug={slug} groups={groups} initialStatus={initialStatus} />
    </div>
  );
}
