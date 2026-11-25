import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMessages } from "@/i18n";
import { getInvitation } from "@/lib/invitation/data";
import { formatShortDate } from "@/invitation/format";
import { ClosedInvitationView, InvitationView } from "@/invitation/invitation-view";
import { coupleTitle } from "@/invitation/types";

// Cada invitación es personal y cambia con el RSVP: se renderiza por request, sin streaming,
// para responder 404 de verdad cuando el token no existe.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/i/[token]">): Promise<Metadata> {
  await connection();
  const { token } = await params;
  const inv = await getInvitation(token);
  const robots = { index: false, follow: false, nocache: true };
  if (!inv) return { title: getMessages().invitation.notFound.title, robots };
  const title = coupleTitle(inv.wedding);
  if (inv.closed) return { title, robots };
  const t = getMessages().invitation;
  const description = `${t.greeting(inv.group.display_name, inv.group.seats_allocated)} · ${formatShortDate(inv.wedding.event_at, inv.wedding.timezone)}`;
  return {
    title: { absolute: title },
    description,
    robots,
    openGraph: { title, description, type: "website", locale: "es_419" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function InvitationPage({ params, searchParams }: PageProps<"/i/[token]">) {
  await connection();
  const { token } = await params;
  const { lang } = await searchParams;
  const inv = await getInvitation(token);
  if (!inv) notFound();
  if (inv.closed) return <ClosedInvitationView inv={inv} />;
  // Segundo idioma: el invitado puede cambiarlo (?lang=en) si la boda lo tiene.
  const chosen =
    typeof lang === "string" && inv.wedding.features.second_language && inv.wedding.languages.includes(lang)
      ? { ...inv, group: { ...inv.group, language: lang } }
      : inv;
  return <InvitationView token={token} inv={chosen} />;
}
