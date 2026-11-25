import { getMessages } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { getInvitation } from "@/lib/invitation/data";
import { buildIcs } from "@/invitation/calendar";
import { coupleTitle } from "@/invitation/types";

export async function GET(_req: Request, ctx: RouteContext<"/i/[token]/calendario.ics">) {
  const { token } = await ctx.params;
  const inv = await getInvitation(token);
  if (!inv || inv.closed) return new Response("No encontrado", { status: 404 });
  const t = getMessages().invitation.calendar;
  const venue = inv.wedding.venues.find((v) => v.kind === "ceremonia") ?? inv.wedding.venues[0];
  const ics = buildIcs({
    uid: `${inv.wedding.id}@invitaciones`,
    title: t.eventTitle(coupleTitle(inv.wedding), inv.wedding.event_type),
    start: inv.wedding.event_at,
    location: venue ? [venue.name, venue.address].filter(Boolean).join(", ") : null,
    url: `${siteUrl}/i/${token}`,
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${inv.wedding.slug}.ics"`,
      "X-Robots-Tag": "noindex",
      "Cache-Control": "private, no-store",
    },
  });
}
