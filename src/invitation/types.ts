import { z } from "zod";

/**
 * Forma de lo que devuelve `public.get_invitation(token)`.
 * Se valida al recibirla para que un cambio en SQL no rompa la página en silencio.
 */

const nullableString = z.string().nullable().optional().transform((v) => v ?? null);

export const venueSchema = z.object({
  kind: z.enum(["ceremonia", "recepcion", "otro"]),
  name: z.string(),
  address: nullableString,
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  maps_url: nullableString,
  waze_url: nullableString,
  starts_at: nullableString,
  notes: nullableString,
});

/** Contenido editable por idioma (lo llena el editor del admin en la fase 3). */
export const localizedContentSchema = z
  .object({
    hero: z
      .object({
        kicker: z.string().optional(),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        photo: z.string().nullable().optional(),
      })
      .partial()
      .optional(),
    story: z.object({ title: z.string().optional(), body: z.string().optional(), photo: z.string().nullable().optional() }).optional(),
    dress_code: z.object({ title: z.string().optional(), body: z.string().optional() }).optional(),
    itinerary: z.array(z.object({ time: z.string(), title: z.string(), description: z.string().optional() })).optional(),
    gifts: z
      .object({
        title: z.string().optional(),
        body: z.string().optional(),
        links: z.array(z.object({ label: z.string(), url: z.url() })).optional(),
        bank: z
          .object({
            bank: z.string().optional(),
            account_type: z.string().optional(),
            number: z.string().optional(),
            holder: z.string().optional(),
            id_number: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    menu_options: z.array(z.string()).optional(),
    music: z.object({ path: z.string().nullable().optional(), title: z.string().nullable().optional() }).optional(),
  })
  .loose();

export type LocalizedContent = z.infer<typeof localizedContentSchema>;

const guestSchema = z.object({
  id: z.uuid(),
  full_name: nullableString,
  is_child: z.boolean(),
  attending: z.boolean().nullable(),
  menu_choice: nullableString,
  allergies: nullableString,
});

const openInvitationSchema = z.object({
  closed: z.literal(false),
  wedding: z.object({
    id: z.uuid(),
    slug: z.string(),
    event_type: z.enum(["boda", "quince"]),
    is_demo: z.boolean(),
    demo_expires_at: nullableString,
    display_title: nullableString,
    partner_1_name: z.string(),
    partner_2_name: nullableString,
    event_at: z.string(),
    timezone: z.string(),
    country_code: z.string(),
    languages: z.array(z.string()),
    default_language: z.string(),
    template_code: nullableString,
    palette_key: nullableString,
    font_key: nullableString,
    content: z.record(z.string(), z.unknown()),
    rsvp_deadline: z.string(),
    couple_contact_phone: nullableString,
    privacy_notice_md: nullableString,
    features: z.object({
      named_passes: z.boolean(),
      menu_allergies: z.boolean(),
      gallery: z.boolean(),
      itinerary: z.boolean(),
      photo_album: z.boolean(),
      second_language: z.boolean(),
    }),
    venues: z.array(venueSchema),
    gallery: z.array(z.object({ path: z.string(), width: z.number().nullable(), height: z.number().nullable() })),
  }),
  group: z.object({
    display_name: z.string(),
    seats_allocated: z.number().int().positive(),
    language: z.string(),
    table_name: nullableString,
    guests: z.array(guestSchema),
  }),
  rsvp: z.object({
    status: z.enum(["pendiente", "confirmado", "rechazado"]),
    attending_count: z.number().int(),
    message_to_couple: nullableString,
    responded_at: nullableString,
    can_edit: z.boolean(),
  }),
  pass_code: nullableString,
});

const closedInvitationSchema = z.object({
  closed: z.literal(true),
  wedding: z.object({
    display_title: nullableString,
    partner_1_name: z.string(),
    partner_2_name: nullableString,
    event_type: z.enum(["boda", "quince"]),
    is_demo: z.boolean(),
  }),
});

export const invitationSchema = z.discriminatedUnion("closed", [openInvitationSchema, closedInvitationSchema]);

export type Invitation = z.infer<typeof invitationSchema>;
export type OpenInvitation = z.infer<typeof openInvitationSchema>;
export type ClosedInvitation = z.infer<typeof closedInvitationSchema>;
export type Venue = z.infer<typeof venueSchema>;
export type InvitationGuest = z.infer<typeof guestSchema>;

/** Contenido en el idioma del grupo, con respaldo al idioma por defecto de la boda. */
export function pickContent(inv: OpenInvitation): LocalizedContent {
  const byLang = inv.wedding.content;
  const raw = byLang[inv.group.language] ?? byLang[inv.wedding.default_language] ?? {};
  const parsed = localizedContentSchema.safeParse(raw);
  return parsed.success ? parsed.data : {};
}

export function coupleTitle(w: { display_title: string | null; partner_1_name: string; partner_2_name: string | null }) {
  return w.display_title ?? [w.partner_1_name, w.partner_2_name].filter(Boolean).join(" & ");
}

// ---------------------------------------------------------------------------
// RSVP (lo que envía el formulario). Mismos límites que valida submit_rsvp en SQL.
// ---------------------------------------------------------------------------
export const rsvpPersonSchema = z.object({
  id: z.uuid().optional(),
  full_name: z.string().trim().min(1, "required").max(120),
  is_child: z.boolean().optional(),
  menu_choice: z.string().trim().max(60).optional(),
  allergies: z.string().trim().max(300).optional(),
});

export const rsvpPayloadSchema = z
  .object({
    attending: z.boolean(),
    people: z.array(rsvpPersonSchema).max(50),
    message: z.string().trim().max(1000).optional(),
  })
  .refine((p) => !p.attending || p.people.length >= 1, { path: ["people"], message: "min" });

export type RsvpPayload = z.infer<typeof rsvpPayloadSchema>;

export const RSVP_ERROR_CODES = ["INVALID_TOKEN", "RATE_LIMITED", "RSVP_CLOSED", "INVALID_PAYLOAD", "SEATS_EXCEEDED", "UNKNOWN"] as const;
export type RsvpErrorCode = (typeof RSVP_ERROR_CODES)[number];
