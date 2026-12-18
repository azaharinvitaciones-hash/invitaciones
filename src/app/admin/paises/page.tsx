import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { CountryEditor } from "./editor";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Países" };

/** Aviso de privacidad y medios de pago por país (se muestran en la invitación y en la landing). */
export default async function CountriesPage() {
  const user = await requireSuperAdmin();
  const rows = await withUser(user.id, (tx) =>
    tx.query<{ country_code: string; name: string; currency: string; usd_rate: number | null; privacy_notice_md: string; payment_methods: string[] }>(
      `select country_code, name, currency, usd_rate::float8 as usd_rate, privacy_notice_md, payment_methods from public.country_settings order by name`,
    ),
  );
  return (
    <section className="space-y-6">
      <PageHeader title="Países" description="Aviso de privacidad, medios de pago y tipo de cambio de cada país. Son textos base: revísalos con un abogado de cada país antes de vender allí." />
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((c) => (
          <CountryEditor key={c.country_code} country={c} />
        ))}
      </div>
    </section>
  );
}
