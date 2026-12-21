import { z } from "zod";
import { localizedContentSchema } from "@/invitation/types";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida");
const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const WEDDING_STATUSES = [
  "demo",
  "pagada",
  "en_diseno",
  "en_revision",
  "aprobada",
  "enviada",
  "evento_pasado",
  "archivada",
] as const;
export type WeddingStatus = (typeof WEDDING_STATUSES)[number];

export const venueInputSchema = z.object({
  kind: z.enum(["ceremonia", "recepcion", "otro"]),
  name: z.string().trim().min(1, "Escribe el nombre del lugar").max(120),
  address: optionalText(200),
  mapsUrl: z.union([z.url(), z.literal("")]).optional().default(""),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  time: z.union([timeStr, z.literal("")]).optional().default(""),
  notes: optionalText(300),
});
export type VenueInput = z.infer<typeof venueInputSchema>;

export const createWeddingSchema = z
  .object({
    eventType: z.enum(["boda", "quince"]),
    partner1: z.string().trim().min(1, "Escribe el nombre").max(60),
    partner2: optionalText(60),
    displayTitle: optionalText(120),
    slug: z
      .string()
      .trim()
      .min(3)
      .max(60)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Solo minúsculas, números y guiones"),
    countryCode: z.string().length(2),
    timezone: z.string().min(3),
    date: dateStr,
    time: timeStr,
    venues: z.array(venueInputSchema).max(4).default([]),
    dressCode: optionalText(200),
    planCode: z.string().min(1),
    addonCodes: z.array(z.string()).default([]),
    templateCode: z.string().min(1),
    paletteKey: z.string().min(1),
    rsvpDeadline: dateStr,
    languages: z.array(z.enum(["es", "en"])).min(1).default(["es"]),
    coupleContactPhone: optionalText(20),
    payment: z
      .object({
        status: z.enum(["pendiente", "parcial", "pagado", "reembolsado"]),
        provider: z.enum(["whop", "transferencia", "efectivo", "otro"]),
        reference: optionalText(120),
        amountUsd: z.number().min(0).max(100000).nullable().optional(),
      })
      .optional(),
    clientEmails: z.array(z.email("Correo inválido")).max(2).default([]),
    fromDemoId: z.uuid().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.eventType === "boda" && !v.partner2) {
      ctx.addIssue({ code: "custom", path: ["partner2"], message: "Escribe el nombre de la otra persona" });
    }
    if (v.rsvpDeadline > v.date) {
      ctx.addIssue({ code: "custom", path: ["rsvpDeadline"], message: "Debe ser antes de la fecha del evento" });
    }
  });
export type CreateWeddingInput = z.infer<typeof createWeddingSchema>;

export const createDemoSchema = z.object({
  names: z.string().trim().min(2, "Escribe los nombres").max(120),
  date: dateStr,
  templateCode: z.string().min(1),
  countryCode: z.string().length(2).default("CO"),
  leadName: optionalText(120),
  leadPhone: optionalText(20),
});
export type CreateDemoInput = z.infer<typeof createDemoSchema>;

export const saveContentSchema = z.object({
  language: z.enum(["es", "en"]),
  content: localizedContentSchema,
  venues: z.array(venueInputSchema).max(4),
  templateCode: z.string().min(1),
  paletteKey: z.string().min(1),
  dateTime: z.object({ date: dateStr, time: timeStr }),
  rsvpDeadline: dateStr,
  coupleContactPhone: optionalText(20),
});
export type SaveContentInput = z.infer<typeof saveContentSchema>;

export const guestGroupInputSchema = z.object({
  id: z.uuid().optional(),
  displayName: z.string().trim().min(1, "Escribe el nombre del grupo").max(120),
  phone: optionalText(30),
  /** País del teléfono cuando no trae prefijo internacional. */
  phoneCountry: z.string().regex(/^[A-Z]{2}$/).nullish(),
  /** El invitado aceptó recibir mensajes. undefined = no cambiar. */
  waConsent: z.boolean().optional(),
  email: z.union([z.email("Correo inválido"), z.literal("")]).optional().default(""),
  seats: z.coerce.number().int().min(1, "Mínimo 1").max(50, "Máximo 50"),
  people: z.array(z.string().trim().max(120)).max(50).default([]),
  tags: z.array(z.string().trim().toLowerCase().max(40)).max(20).default([]),
  language: z.enum(["es", "en"]).nullable().optional(),
  internalNotes: optionalText(1000),
});
export type GuestGroupInput = z.infer<typeof guestGroupInputSchema>;
