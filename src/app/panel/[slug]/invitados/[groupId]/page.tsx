import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { RequestChangeButton } from "@/components/panel/request-change";
import { ClientGroupDialog } from "@/components/panel/client-group-dialog";
import { PanelBlock } from "@/components/panel/page-header";
import { loadPanel } from "@/lib/panel/context";
import { getGroupDetail } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function GroupDetailPage({ params }: PageProps<"/panel/[slug]/invitados/[groupId]">) {
  const { slug, groupId } = await params;
  const { user, wedding, has } = await loadPanel(slug);
  const d = await withUser(user.id, (tx) => getGroupDetail(tx, wedding.id, groupId)).catch(() => null);
  if (!d) notFound();
  const t = getMessages();
  const g = t.panel.group;
  const fmt = (x: Date | string) =>
    new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: wedding.timezone }).format(new Date(x));
  const going = d.guests.filter((x) => x.attending);
  const facts = [
    t.panel.guests.seats(d.group.seats_allocated),
    d.group.table_name ? `${g.table} ${d.group.table_name}` : null,
    d.group.phone_e164 ? formatPhone(d.group.phone_e164) : null,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <Link
        href={`/panel/${slug}/invitados`}
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {g.back}
      </Link>

      <div className="-mt-2 space-y-2">
        {/* Teléfono: estado a la derecha. Pantallas anchas: junto al nombre, para leerlos juntos. */}
        <div className="flex items-start justify-between gap-3 sm:justify-start sm:gap-4">
          <h2 className="min-w-0 font-heading text-3xl leading-tight font-medium text-balance">{d.group.display_name}</h2>
          <span className="shrink-0 pt-2">
            <RsvpStatusBadge status={d.group.status} />
          </span>
        </div>
        <p className="nums text-sm text-muted-foreground">{facts.join(" · ")}</p>
      </div>

      <PanelBlock title={g.whoGoes}>
        {d.group.status === "pendiente" ? (
          <p className="text-muted-foreground">{g.noOneYet}</p>
        ) : d.group.status === "rechazado" ? (
          <p className="text-muted-foreground">{g.notGoing}</p>
        ) : (
          <ul className="divide-y">
            {going.map((p) => (
              <li key={p.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="font-medium">{p.full_name}</p>
                {has("menu_allergies") && (p.menu_choice || p.allergies) && (
                  <p className="text-sm text-muted-foreground">
                    {p.menu_choice ? `${g.menu}: ${p.menu_choice}` : ""}
                    {p.menu_choice && p.allergies ? " · " : ""}
                    {p.allergies ? `${g.allergies}: ${p.allergies}` : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {d.group.message_to_couple && (
          <blockquote className="rounded-lg bg-accent/50 px-4 py-3 font-heading text-lg leading-snug">
            <span className="sr-only">{g.message}: </span>“{d.group.message_to_couple}”
          </blockquote>
        )}
      </PanelBlock>

      <PanelBlock title={g.history}>
        {!d.messages.length ? (
          <p className="text-sm text-muted-foreground">{g.noMessages}</p>
        ) : (
          <ul className="divide-y text-sm">
            {d.messages.map((m) => (
              <li key={m.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <span>
                  <span className="font-medium">{m.reminder ? g.reminder : g.invitation}</span>
                  <span className="text-muted-foreground"> · {fmt(m.sent_at ?? m.created_at)}</span>
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {t.panel.messageStatus[m.status as keyof typeof t.panel.messageStatus] ?? m.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </PanelBlock>

      {d.history.length > 0 && (
        <PanelBlock title={g.changes}>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {d.history.map((h) => (
              <li key={h.id}>
                {h.snapshot.attending ? g.confirmedOn(fmt(h.created_at), h.snapshot.attending_count) : g.declinedOn(fmt(h.created_at))}
              </li>
            ))}
          </ul>
        </PanelBlock>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <RequestChangeButton weddingId={wedding.id} groupId={d.group.id} groupName={d.group.display_name} />
        {wedding.client_can_edit_guests && <ClientGroupDialog weddingId={wedding.id} country={wedding.country_code} group={d.group} />}
      </div>
    </div>
  );
}
