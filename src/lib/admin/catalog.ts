import "server-only";
import type { Tx } from "@/lib/db";
import { getTemplate } from "@/invitation/templates/registry";

export type CatalogPlan = { code: string; name: string; price_usd: number; features: Record<string, unknown>; is_featured: boolean };
export type CatalogAddon = { code: string; name: string; price_usd: number; description: string | null };
export type CatalogTemplate = {
  code: string;
  name: string;
  event_type: "boda" | "quince";
  is_active: boolean;
  palettes: { key: string; name: string; bg: string; ink: string; accent: string }[];
};
export type CatalogCountry = { country_code: string; name: string; default_timezone: string; currency: string };
export type Catalog = { plans: CatalogPlan[]; addons: CatalogAddon[]; templates: CatalogTemplate[]; countries: CatalogCountry[] };

/** Paquetes, complementos, plantillas programadas y países (para formularios del admin). */
export async function loadCatalog(tx: Tx): Promise<Catalog> {
  const [plans, addons, templates, countries] = await Promise.all([
    tx.query<CatalogPlan>(`select code, name, price_usd::float8 as price_usd, features, is_featured from public.plans where is_active order by sort`),
    tx.query<CatalogAddon>(`select code, name, price_usd::float8 as price_usd, description from public.addons where is_active order by sort`),
    tx.query<{ code: string; name: string; event_type: "boda" | "quince"; is_active: boolean }>(
      `select code, name, event_type, is_active from public.templates order by sort`,
    ),
    tx.query<CatalogCountry>(`select country_code, name, default_timezone, currency from public.country_settings where is_active order by name`),
  ]);
  return {
    plans,
    addons,
    countries,
    // Solo las plantillas ya programadas (y activas) se pueden elegir; las paletas vienen del código.
    templates: templates
      .filter((t) => t.is_active && getTemplate(t.code).code === t.code)
      .map((t) => ({
        ...t,
        palettes: Object.values(getTemplate(t.code).palettes).map((p) => ({ key: p.key, name: p.name, bg: p.bg, ink: p.ink, accent: p.accent })),
      })),
  };
}
