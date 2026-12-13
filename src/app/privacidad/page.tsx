import type { Metadata } from "next";
import Link from "next/link";
import { LogoHorizontal } from "@/components/shared/brand";
import { cacheLife } from "next/cache";
import { asSystem } from "@/lib/db";

export const metadata: Metadata = { title: "Aviso de privacidad", robots: { index: true, follow: true } };

async function notices() {
  "use cache";
  cacheLife("hours");
  try {
    return await asSystem(
      (tx) => tx.query<{ name: string; privacy_notice_md: string }>(`select name, privacy_notice_md from public.country_settings where is_active order by name`),
      { cacheable: true },
    );
  } catch {
    return [];
  }
}

/** Aviso de privacidad general + texto por país (editable en /admin/paises). */
export default async function PrivacyPage() {
  const rows = await notices();
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-5 py-16">
      <Link href="/" className="inline-flex min-h-11 items-center rounded-sm text-[1.3rem]">
        <LogoHorizontal />
      </Link>
      <h1 className="font-heading text-4xl">Aviso de privacidad</h1>
      <section className="space-y-3 text-muted-foreground">
        <p>
          Tratamos los datos de las parejas y de sus invitados (nombre, teléfono, correo, respuesta, menú, alergias y mensajes) únicamente para crear
          la invitación, gestionar las confirmaciones, enviar recordatorios por WhatsApp y entregar la lista final del evento.
        </p>
        <p>
          Los datos de cada boda solo los ven la pareja y nuestro equipo asignado. No los vendemos ni los compartimos con terceros, salvo con los
          proveedores técnicos necesarios para prestar el servicio (alojamiento, base de datos y WhatsApp Business de Meta).
        </p>
        <p>
          Al terminar el tiempo en línea, la invitación deja de estar disponible. Cualquier persona puede pedirnos acceder, corregir o borrar sus
          datos escribiéndonos por WhatsApp; los invitados pueden dejar de recibir recordatorios respondiendo BAJA.
        </p>
      </section>
      {rows.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-heading text-2xl">Por país</h2>
          {rows.map((r) => (
            <div key={r.name} className="rounded-2xl border bg-card p-5">
              <h3 className="font-medium">{r.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{r.privacy_notice_md}</p>
            </div>
          ))}
        </section>
      )}
      <p className="text-xs text-muted-foreground">Texto base: revisar con asesoría legal de cada país antes de operar.</p>
    </main>
  );
}
