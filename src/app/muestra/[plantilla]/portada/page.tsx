import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationView } from "@/invitation/invitation-view";
import { PROGRAMMED_TEMPLATES } from "@/invitation/templates/registry";
import { SAMPLE_TOKEN, sampleInvitation } from "@/landing/sample";

// Igual que /muestra/[plantilla]: se carga en un iframe, sin navegación cliente.
export const instant = false;

export const metadata: Metadata ={ title: "Invitación de muestra", robots: { index: false, follow: false } };

export function generateStaticParams() {
  return PROGRAMMED_TEMPLATES.map((plantilla) => ({ plantilla }));
}

/** Muestra con la portada abierta (sin sobre): vista previa de las tarjetas de "Estilos". Estática. */
export default async function SampleCoverPage({ params }: PageProps<"/muestra/[plantilla]/portada">) {
  const { plantilla } = await params;
  if (!PROGRAMMED_TEMPLATES.includes(plantilla)) notFound();
  return <InvitationView token={SAMPLE_TOKEN} inv={sampleInvitation(plantilla)} initiallyOpened />;
}
