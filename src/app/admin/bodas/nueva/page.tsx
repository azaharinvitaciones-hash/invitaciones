import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { loadCatalog } from "@/lib/admin/catalog";
import { getWedding, listVenues } from "@/lib/weddings/repo";
import { utcToZoned } from "@/lib/tz";
import { getMessages } from "@/i18n";
import { PageHeader } from "@/components/admin/page-header";
import { WeddingWizard } from "./wizard";

// Depende de la sesión: siempre por request.
export const instant = false;

const t = getMessages().admin.wizard;
export const metadata: Metadata = { title: t.title };

/** Asistente de nueva boda. Con ?demo=<id> convierte una demo sin volver a capturar datos. */
export default async function NewWeddingPage({ searchParams }: PageProps<"/admin/bodas/nueva">) {
  const user = await requireStaff();
  const { demo } = await searchParams;
  const demoId = typeof demo === "string" ? demo : undefined;

  const { catalog, defaults } = await withUser(user.id, async (tx) => {
    const catalog = await loadCatalog(tx);
    if (!demoId) return { catalog, defaults: {} };
    const w = await getWedding(tx, demoId);
    if (!w || !w.is_demo) return { catalog, defaults: {} };
    const venues = await listVenues(tx, demoId);
    const local = utcToZoned(w.event_at, w.timezone);
    return {
      catalog,
      defaults: {
        eventType: w.event_type,
        partner1: w.partner_1_name,
        partner2: w.partner_2_name ?? "",
        displayTitle: w.display_title ?? "",
        slug: w.slug.replace(/^demo-/, ""),
        countryCode: w.country_code,
        timezone: w.timezone,
        date: local.date,
        time: local.time,
        templateCode: w.template_code ?? undefined,
        paletteKey: w.palette_key ?? undefined,
        venues: venues.map((v) => ({
          kind: v.kind,
          name: v.name,
          address: v.address ?? "",
          mapsUrl: v.maps_url ?? "",
          lat: v.lat,
          lng: v.lng,
          time: v.starts_at ? utcToZoned(v.starts_at, w.timezone).time : "",
          notes: v.notes ?? "",
        })),
        coupleContactPhone: w.lead_phone ?? "",
      },
    };
  });

  return (
    <section className="space-y-6">
      <PageHeader title={demoId ? t.convertTitle : t.title} />
      <WeddingWizard catalog={catalog} isSuperAdmin={user.role === "super_admin"} defaults={defaults} demoId={defaults && demoId ? demoId : undefined} />
    </section>
  );
}
