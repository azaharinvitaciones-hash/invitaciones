import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { RequestChangeButton } from "@/components/panel/request-change";
import { ClientGroupDialog } from "@/components/panel/client-group-dialog";
import { loadPanel } from "@/lib/panel/context";
import { getGroupDetail } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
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

  return (
    <div className="space-y-5">
      <Link href={`/panel/${slug}/invitados`} className="text-sm underline underline-offset-4">
        ← {g.back}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-3xl leading-tight font-medium">{d.group.display_name}</h2>
          <p className="text-sm text-muted-foreground">
            {t.panel.guests.seats(d.group.seats_allocated)}
            {d.group.table_name ? ` · ${g.table} ${d.group.table_name}` : ""}
            {d.group.phone_e164 ? ` · ${d.group.phone_e164}` : ""}
          </p>
        </div>
        <RsvpStatusBadge status={d.group.status} />
      </div>

      <Card>
        <CardContent className="space-y-3 py-5">
          <h3 className="font-medium">{g.whoGoes}</h3>
          {d.group.status === "pendiente" ? (
            <p className="text-muted-foreground">{g.noOneYet}</p>
          ) : d.group.status === "rechazado" ? (
            <p className="text-muted-foreground">{g.notGoing}</p>
          ) : (
            <ul className="divide-y">
              {going.map((p) => (
                <li key={p.id} className="py-2">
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
            <blockquote className="rounded-xl bg-accent/50 p-4 italic">
              <span className="sr-only">{g.message}: </span>“{d.group.message_to_couple}”
            </blockquote>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-5">
          <h3 className="font-medium">{g.history}</h3>
          {!d.messages.length ? (
            <p className="text-sm text-muted-foreground">{g.noMessages}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {d.messages.map((m) => (
                <li key={m.id} className="flex justify-between gap-3">
                  <span>
                    {m.reminder ? g.reminder : g.invitation} · {fmt(m.sent_at ?? m.created_at)}
                  </span>
                  <span className="text-muted-foreground">{t.panel.messageStatus[m.status as keyof typeof t.panel.messageStatus] ?? m.status}</span>
                </li>
              ))}
            </ul>
          )}
          {d.history.length > 0 && (
            <>
              <h3 className="pt-2 font-medium">{g.changes}</h3>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {d.history.map((h) => (
                  <li key={h.id}>
                    {h.snapshot.attending ? g.confirmedOn(fmt(h.created_at), h.snapshot.attending_count) : g.declinedOn(fmt(h.created_at))}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <RequestChangeButton weddingId={wedding.id} groupId={d.group.id} groupName={d.group.display_name} />
        {wedding.client_can_edit_guests && <ClientGroupDialog weddingId={wedding.id} country={wedding.country_code} group={d.group} />}
      </div>
    </div>
  );
}
