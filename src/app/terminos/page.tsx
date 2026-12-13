import type { Metadata } from "next";
import Link from "next/link";
import { LogoHorizontal } from "@/components/shared/brand";

export const metadata: Metadata = { title: "Términos del servicio", robots: { index: true, follow: true } };

/** Términos del servicio (borrador base: revisar con asesoría legal). */
export default function TermsPage() {
  const items = [
    ["El servicio", "Diseñamos y publicamos una invitación digital de boda, la enviamos a los invitados por WhatsApp, gestionamos las confirmaciones y entregamos la lista final, según el paquete contratado."],
    ["Pago", "El pago es único, en dólares estadounidenses, y se realiza antes de iniciar el diseño. No hay mensualidades ni cobros por invitado o por envío."],
    ["Plazos", "Entregamos la primera versión en 72 horas desde que recibimos el pago y los datos completos (24 a 48 horas con entrega express)."],
    ["Cambios", "Cada paquete incluye un número de rondas de cambios de diseño. Los cambios en la lista de invitados se solicitan desde el panel."],
    ["Responsabilidad de la pareja", "La pareja garantiza que tiene autorización para compartir los datos de sus invitados con el fin de enviarles la invitación."],
    ["Tiempo en línea", "La invitación permanece en línea durante el tiempo del paquete (6 o 12 meses). Después muestra una página de cierre."],
    ["Garantía", "Si algo no funciona como se acordó, lo corregimos sin costo."],
  ];
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-5 py-16">
      <Link href="/" className="inline-flex min-h-11 items-center rounded-sm text-[1.3rem]">
        <LogoHorizontal />
      </Link>
      <h1 className="font-heading text-4xl">Términos del servicio</h1>
      <dl className="space-y-5">
        {items.map(([k, v]) => (
          <div key={k}>
            <dt className="font-medium">{k}</dt>
            <dd className="mt-1 text-muted-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Borrador base: revisar con asesoría legal antes de publicar.</p>
    </main>
  );
}
