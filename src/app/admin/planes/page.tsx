import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { PageHeader, SectionTitle } from "@/components/admin/page-header";
import { AddonEditor, PlanEditor, type PlanRow } from "./editors";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Paquetes y precios" };

export default async function PlansPage() {
  const user = await requireSuperAdmin();
  const { plans, addons } = await withUser(user.id, async (tx) => ({
    plans: await tx.query<PlanRow>(`select code, name, description, price_usd::float8 as price_usd, is_featured, is_active, features from public.plans order by sort`),
    addons: await tx.query<{ code: string; name: string; price_usd: number; is_active: boolean }>(
      `select code, name, price_usd::float8 as price_usd, is_active from public.addons order by sort`,
    ),
  }));
  return (
    <section className="space-y-6">
      <PageHeader
        title="Paquetes y precios"
        description="Precios en USD. Se muestran en la landing y en el asistente de nueva boda. Los cambios aplican a bodas nuevas o al cambiar el paquete; las ya vendidas conservan lo que compraron."
      />
      <div className="grid gap-4 xl:grid-cols-3">
        {plans.map((p) => (
          <PlanEditor key={p.code} plan={p} />
        ))}
      </div>
      <section className="space-y-3">
        <SectionTitle>Complementos</SectionTitle>
        <ul className="divide-y rounded-xl border bg-card px-4">
          {addons.map((a) => (
            <AddonEditor key={a.code} addon={a} />
          ))}
        </ul>
      </section>
    </section>
  );
}
