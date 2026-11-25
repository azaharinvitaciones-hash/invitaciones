import type { OpenInvitation } from "@/invitation/types";

/**
 * Invitación de muestra para la landing (sin base de datos). Datos ficticios; el RSVP se simula
 * en el navegador y no envía nada (token "muestra").
 */
export const SAMPLE_TOKEN = "muestra";

/**
 * Fotos de demostración (Unsplash License, uso comercial libre) en /public/demo/parejas.
 * Cada plantilla tiene una portada que combina con su estilo.
 */
const P = (name: string) => `/demo/parejas/${name}.jpg`;
const HERO_BY_TEMPLATE: Record<string, string> = {
  "sobre-marfil": P("tuxedo"),
  "jardin-botanico": P("beso"),
  "noche-dorada": P("baile"),
  terracota: P("campo"),
  mediterraneo: P("pasillo"),
  "editorial-minimal": P("bn"),
};
const SAMPLE_GALLERY = ["colina", "campo2", "manos", "novia", "silueta", "ramo", "gris", "bosque"].map((n) => ({
  path: P(n),
  width: null,
  height: null,
}));

export function sampleInvitation(templateCode: string, paletteKey: string | null = null): OpenInvitation {
  return {
    closed: false,
    wedding: {
      id: "00000000-0000-4000-8000-0000000000aa",
      slug: "muestra",
      event_type: "boda",
      is_demo: false,
      demo_expires_at: null,
      display_title: "Valeria & Andrés",
      partner_1_name: "Valeria",
      partner_2_name: "Andrés",
      event_at: "2027-05-15T22:00:00.000Z",
      timezone: "America/Mexico_City",
      country_code: "MX",
      languages: ["es"],
      default_language: "es",
      template_code: templateCode,
      palette_key: paletteKey,
      font_key: null,
      content: {
        es: {
          hero: { subtitle: "Queremos celebrarlo contigo.", photo: HERO_BY_TEMPLATE[templateCode] ?? P("tuxedo") },
          story: {
            title: "Nuestra historia",
            photo: P("gris"),
            body: "Nos conocimos en la boda de unos amigos y desde entonces no dejamos de bailar. Ahora queremos que bailes con nosotros.",
          },
          dress_code: { title: "Código de vestimenta", body: "Formal" },
          gifts: {
            title: "Mesa de regalos",
            body: "Tu presencia es nuestro mejor regalo. Si quieres tener un detalle con nosotros:",
            links: [{ label: "Mesa de regalos", url: "https://example.com" }],
          },
          faq: [
            { q: "¿Puedo llevar acompañante?", a: "Tu invitación indica los lugares reservados para ti." },
            { q: "¿Hay estacionamiento?", a: "Sí, sin costo, en el mismo jardín." },
          ],
          menu_options: ["Tradicional", "Vegetariano", "Infantil"],
          music: { path: "/demo/musica-demo.wav", title: "Pista de demostración" },
        },
      },
      rsvp_deadline: "2027-04-20T05:59:00.000Z",
      couple_contact_phone: null,
      privacy_notice_md: "Invitación de muestra con datos ficticios: no se guarda ni se envía ninguna información.",
      features: { named_passes: true, menu_allergies: true, gallery: true, itinerary: false, photo_album: false, second_language: false },
      venues: [
        {
          kind: "ceremonia",
          name: "Parroquia de San Juan",
          address: "Centro histórico",
          lat: null,
          lng: null,
          maps_url: "https://maps.google.com",
          waze_url: null,
          starts_at: "2027-05-15T22:00:00.000Z",
          notes: null,
        },
        {
          kind: "recepcion",
          name: "Jardín Los Olivos",
          address: "A 10 minutos de la parroquia",
          lat: null,
          lng: null,
          maps_url: "https://maps.google.com",
          waze_url: null,
          starts_at: "2027-05-16T00:00:00.000Z",
          notes: null,
        },
      ],
      gallery: SAMPLE_GALLERY,
    },
    group: { display_name: "Familia Ejemplo", seats_allocated: 2, language: "es", table_name: null, guests: [] },
    rsvp: { status: "pendiente", attending_count: 0, message_to_couple: null, responded_at: null, can_edit: true },
    pass_code: null,
  };
}
