import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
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
      <div>
        <h1 className="font-heading text-4xl font-medium">Paquetes y precios</h1>
        <p className="text-muted-foreground">Precios en USD. Se muestran en la landing y en el asistente de nueva boda.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => (
          <PlanEditor key={p.code} plan={p} />
        ))}
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-medium">Complementos</h2>
        <ul className="divide-y rounded-2xl border bg-card px-4">
          {addons.map((a) => (
            <AddonEditor key={a.code} addon={a} />
          ))}
        </ul>
      </section>
    </section>
  );
}
