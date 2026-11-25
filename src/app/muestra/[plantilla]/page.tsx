import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationView } from "@/invitation/invitation-view";
import { PROGRAMMED_TEMPLATES } from "@/invitation/templates/registry";
import { SAMPLE_TOKEN, sampleInvitation } from "@/landing/sample";

// Las muestras se prerenderizan por plantilla (generateStaticParams) y se cargan dentro de un iframe en la
// landing, sin navegación cliente: no necesitan validación de navegación instantánea.
export const instant = false;

export const metadata: Metadata = { title: "Invitación de muestra", robots: { index: false, follow: false } };

/** Invitación de muestra por plantilla. Se ve en la landing dentro de un celular. */
export function generateStaticParams() {
  return PROGRAMMED_TEMPLATES.map((plantilla) => ({ plantilla }));
}

export default async function SamplePage({ params }: PageProps<"/muestra/[plantilla]">) {
  const { plantilla } = await params;
  if (!PROGRAMMED_TEMPLATES.includes(plantilla)) notFound();
  return <InvitationView token={SAMPLE_TOKEN} inv={sampleInvitation(plantilla)} />;
}
