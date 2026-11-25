import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { isFeatureEnabled, normalizeFeatures, type FeatureKey } from "@/lib/features";
import { getPanelWedding } from "./repo";

/** Carga (una vez por request) la boda del panel por slug. Si no es del usuario, 404 (RLS). */
export const loadPanel = cache(async (slug: string) => {
  const user = await requireUser(`/panel/${slug}`);
  const { wedding, plans } = await withUser(user.id, async (tx) => ({
    wedding: await getPanelWedding(tx, slug),
    plans: await tx.query<{ name: string; features: Record<string, unknown> }>(`select name, features from public.plans where is_active order by sort`),
  }));
  if (!wedding) notFound();
  const features = normalizeFeatures(wedding.features);
  const has = (k: FeatureKey) => isFeatureEnabled(features, k);
  /** Primer paquete que incluye la función (para el mensaje de "mejora tu paquete"). */
  const minPlanFor = (k: FeatureKey) =>
    plans.find((p) => isFeatureEnabled(normalizeFeatures(p.features), k) && (k !== "export_level" || p.features.export_level === "completa"))?.name ?? null;
  return { user, wedding, features, has, minPlanFor };
});
