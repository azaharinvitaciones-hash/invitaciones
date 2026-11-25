import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { InvitationView } from "@/invitation/invitation-view";
import { invitationSchema } from "@/invitation/types";

export const instant = false;
export const metadata: Metadata = { title: "Vista previa", robots: { index: false, follow: false } };

/**
 * Vista previa de la invitación (editor del equipo y panel de la pareja), con un grupo de ejemplo.
 * ?abrir=1 muestra el contenido sin el sobre; ?lang=en, el segundo idioma.
 */
export default async function PreviewPage({ params, searchParams }: PageProps<"/vista-previa/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  // Staff de la boda o la pareja (lo verifica preview_invitation en la base).
  const user = await requireUser();
  const lang = sp.lang === "en" ? "en" : null;
  const raw = await withUser(user.id, (tx) =>
    tx.query<{ r: unknown }>(`select public.preview_invitation($1, $2) as r`, [id, lang]),
  ).catch(() => null);
  const parsed = invitationSchema.safeParse(raw?.[0]?.r);
  if (!parsed.success || parsed.data.closed) notFound();
  return <InvitationView token="vista-previa" inv={parsed.data} initiallyOpened={sp.abrir === "1"} />;
}
