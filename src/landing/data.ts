import "server-only";
import { cacheLife } from "next/cache";
import { asSystem } from "@/lib/db";
import { PROGRAMMED_TEMPLATES } from "@/invitation/templates/registry";

export type LandingPlan = { code: string; name: string; description: string | null; price_usd: number; is_featured: boolean; features: Record<string, unknown> };
export type LandingAddon = { code: string; name: string; description: string | null; price_usd: number };
export type LandingTemplate = { code: string; name: string; description: string | null };
export type LandingCountry = { country_code: string; name: string; currency: string; usd_rate: number | null; payment_methods: string[] };
export type LandingData = { plans: LandingPlan[]; addons: LandingAddon[]; templates: LandingTemplate[]; countries: LandingCountry[] };

/** Valores de respaldo (los del seed) si la base no está disponible al compilar. */
const FALLBACK: LandingData = {
  plans: [
    { code: "esencial", name: "Esencial", description: "Invitación personalizada y confirmaciones en tiempo real.", price_usd: 39, is_featured: false, features: { export_level: "basica", design_rounds: 1, online_months: 6 } },
    {
      code: "control_total",
      name: "Control Total",
      description: "Pases con nombre, QR y recordatorios automáticos por WhatsApp.",
      price_usd: 99,
      is_featured: true,
      features: { named_passes: true, qr_checkin: true, wa_reminders: true, menu_allergies: true, export_level: "completa", gallery: true, save_the_date: true, design_rounds: 2, online_months: 6 },
    },
    {
      code: "concierge",
      name: "Concierge",
      description: "Todo resuelto: mesas, itinerario, álbum y respuestas por WhatsApp.",
      price_usd: 179,
      is_featured: false,
      features: { named_passes: true, qr_checkin: true, wa_reminders: true, menu_allergies: true, export_level: "completa", gallery: true, save_the_date: true, tables: true, itinerary: true, photo_album: true, wa_inbox: true, second_language: true, express_round: true, design_rounds: 2, online_months: 12 },
    },
  ],
  addons: [
    { code: "express", name: "Entrega express 24–48 h", description: null, price_usd: 15 },
    { code: "album_qr", name: "Álbum QR de fotos", description: null, price_usd: 19 },
    { code: "save_the_date", name: "Save the date animado", description: null, price_usd: 15 },
    { code: "segundo_idioma", name: "Segundo idioma", description: null, price_usd: 15 },
    { code: "video_vertical", name: "Video vertical para estados", description: null, price_usd: 25 },
  ],
  templates: [
    { code: "sobre-marfil", name: "Marfil", description: "Sobre lacrado, papel de algodón y caligrafía clásica." },
    { code: "jardin-botanico", name: "Jardín", description: "Ilustraciones botánicas y tonos frescos." },
    { code: "noche-dorada", name: "Noche Dorada", description: "Fondo profundo, detalles dorados y gala de noche." },
    { code: "terracota", name: "Terracota", description: "Cálida, para bodas en hacienda o campo." },
    { code: "mediterraneo", name: "Mediterráneo", description: "Azul y blanco, ideal para bodas en playa." },
    { code: "editorial-minimal", name: "Editorial", description: "Minimalista tipo revista, tipografía protagonista." },
  ],
  countries: [
    { country_code: "CO", name: "Colombia", currency: "COP", usd_rate: 4000, payment_methods: ["Tarjeta", "PSE", "Nequi", "Transferencia"] },
    { country_code: "MX", name: "México", currency: "MXN", usd_rate: 18, payment_methods: ["Tarjeta", "OXXO", "SPEI"] },
    { country_code: "EC", name: "Ecuador", currency: "USD", usd_rate: 1, payment_methods: ["Tarjeta", "Transferencia"] },
    { country_code: "GT", name: "Guatemala", currency: "GTQ", usd_rate: 7.7, payment_methods: ["Tarjeta", "Transferencia"] },
    { country_code: "CL", name: "Chile", currency: "CLP", usd_rate: 950, payment_methods: ["Tarjeta", "Transferencia"] },
    { country_code: "PE", name: "Perú", currency: "PEN", usd_rate: 3.7, payment_methods: ["Tarjeta", "Yape", "Transferencia"] },
    { country_code: "AR", name: "Argentina", currency: "ARS", usd_rate: 1200, payment_methods: ["Tarjeta", "Transferencia"] },
    { country_code: "US", name: "Estados Unidos", currency: "USD", usd_rate: 1, payment_methods: ["Tarjeta"] },
  ],
};

/** Catálogo público para la landing, cacheado por hora (precios y plantillas se editan en el admin). */
export async function loadLandingData(): Promise<LandingData> {
  "use cache";
  cacheLife("hours");
  try {
    return await asSystem(
      async (tx) => ({
        plans: await tx.query<LandingPlan>(
          `select code, name, description, price_usd::float8 as price_usd, is_featured, features from public.plans where is_active order by sort`,
        ),
        addons: await tx.query<LandingAddon>(`select code, name, description, price_usd::float8 as price_usd from public.addons where is_active order by sort`),
        templates: (
          await tx.query<LandingTemplate>(`select code, name, description from public.templates where show_on_landing and is_active order by sort`)
        ).filter((t) => PROGRAMMED_TEMPLATES.includes(t.code)),
        countries: await tx.query<LandingCountry>(
          `select country_code, name, currency, usd_rate::float8 as usd_rate, payment_methods from public.country_settings where is_active order by name`,
        ),
      }),
      { cacheable: true },
    );
  } catch {
    return FALLBACK;
  }
}
