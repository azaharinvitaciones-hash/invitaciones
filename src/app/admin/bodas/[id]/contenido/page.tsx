import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { loadCatalog } from "@/lib/admin/catalog";
import { getWedding, listPhotos, listVenues } from "@/lib/weddings/repo";
import { utcToZoned } from "@/lib/tz";
import { mediaUrl } from "@/invitation/media";
import { localizedContentSchema } from "@/invitation/types";
import { ContentEditor, type EditorValues } from "./editor";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function ContentPage({ params, searchParams }: PageProps<"/admin/bodas/[id]/contenido">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireStaff();
  const data = await withUser(user.id, async (tx) => {
    const w = await getWedding(tx, id);
    if (!w) return null;
    const [venues, photos, catalog] = await Promise.all([listVenues(tx, id), listPhotos(tx, id), loadCatalog(tx)]);
    return { w, venues, photos, catalog };
  });
  if (!data) notFound();
  const { w, venues, photos, catalog } = data;

  const language = sp.lang === "en" && w.languages.includes("en") ? "en" : (w.default_language as "es" | "en");
  const parsed = localizedContentSchema.safeParse(w.content[language] ?? {});
  const c = parsed.success ? parsed.data : {};
  const local = utcToZoned(w.event_at, w.timezone);
  const deadline = w.rsvp_deadline ? utcToZoned(w.rsvp_deadline, w.timezone).date : local.date;

  const initial: EditorValues = {
    templateCode: w.template_code ?? catalog.templates[0]?.code ?? "",
    paletteKey: w.palette_key ?? "",
    date: local.date,
    time: local.time,
    rsvpDeadline: deadline,
    coupleContactPhone: w.couple_contact_phone ?? "",
    hero: { kicker: c.hero?.kicker ?? "", subtitle: c.hero?.subtitle ?? "", photo: c.hero?.photo ?? "" },
    story: { title: c.story?.title ?? "", body: c.story?.body ?? "", photo: c.story?.photo ?? "" },
    dress: { title: c.dress_code?.title ?? "", body: c.dress_code?.body ?? "" },
    itinerary: (c.itinerary ?? []).map((i) => ({ time: i.time, title: i.title, description: i.description ?? "" })),
    gifts: {
      title: c.gifts?.title ?? "",
      body: c.gifts?.body ?? "",
      links: c.gifts?.links ?? [],
      bank: {
        bank: c.gifts?.bank?.bank ?? "",
        account_type: c.gifts?.bank?.account_type ?? "",
        number: c.gifts?.bank?.number ?? "",
        holder: c.gifts?.bank?.holder ?? "",
        id_number: c.gifts?.bank?.id_number ?? "",
      },
    },
    faq: c.faq ?? [],
    menuText: (c.menu_options ?? []).join("\n"),
    music: { path: c.music?.path ?? "", title: c.music?.title ?? "" },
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
  };

  const f = w.features as Record<string, unknown>;
  const prefix = mediaUrl("x/y")!.replace(/x\/y$/, "");

  return (
    <ContentEditor
      weddingId={id}
      language={language}
      languages={w.languages}
      initial={initial}
      catalog={catalog}
      features={{ itinerary: f.itinerary === true, gallery: f.gallery === true, menu: f.menu_allergies === true }}
      photos={photos.map((p) => ({ id: p.id, storage_path: p.storage_path, url: mediaUrl(p.storage_path)! }))}
      mediaPrefix={prefix}
    />
  );
}
