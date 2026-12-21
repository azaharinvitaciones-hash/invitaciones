"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { CountryCode } from "libphonenumber-js";
import { requireUser } from "@/lib/auth/session";
import { dbErrorCode, withUser } from "@/lib/db";
import { errorText, type ActionResult } from "@/lib/admin/action";
import * as panel from "@/lib/panel/repo";
import { saveGroup } from "@/lib/weddings/repo";
import { guestGroupInputSchema } from "@/lib/weddings/schemas";

async function asUser<T>(fn: Parameters<typeof withUser<T>>[1]): Promise<ActionResult<T>> {
  const user = await requireUser("/panel");
  try {
    return { ok: true, data: await withUser(user.id, fn) };
  } catch (err) {
    const code = dbErrorCode(err);
    if (code === "UNKNOWN") console.error("[panel]", err);
    return { ok: false, error: code === "NOT_IN_REVIEW" ? "Tu invitación todavía no está lista para aprobar." : errorText(code) };
  }
}

const requestSchema = z.object({
  type: z.enum(["diseno", "agregar_invitados", "quitar_invitados", "corregir_datos", "otro"]),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(4000).optional(),
  groupId: z.uuid().nullable().optional(),
});

export async function createRequestAction(weddingId: string, raw: unknown): Promise<ActionResult<string>> {
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: errorText("INVALID") };
  const r = await asUser((tx) => panel.createChangeRequest(tx, weddingId, parsed.data));
  if (r.ok) refresh();
  return r;
}

const FEATURE_LABEL: Record<string, string> = {
  tables: "Mesas e itinerario",
  photo_album: "Álbum QR de fotos",
  menu_allergies: "Menú y alergias en el RSVP",
  export_level: "Lista final completa",
};

/** "Quiero mejorar mi paquete": crea una solicitud para que el equipo lo contacte. */
export async function requestUpgradeAction(weddingId: string, feature: string): Promise<ActionResult<string>> {
  return createRequestAction(weddingId, {
    type: "otro",
    title: `Quiero mejorar mi paquete: ${FEATURE_LABEL[feature] ?? feature}`,
    body: "Solicitud enviada desde el panel.",
  });
}

export async function setMessageHiddenAction(groupId: string, hidden: boolean): Promise<ActionResult> {
  const r = await asUser(async (tx) => {
    await tx.query(`select public.set_message_hidden($1, $2)`, [groupId, hidden]);
    return null;
  });
  if (r.ok) refresh();
  return r;
}

export async function approveDesignAction(weddingId: string, comment: string): Promise<ActionResult> {
  const r = await asUser(async (tx) => {
    await tx.query(`select public.approve_design($1, $2)`, [weddingId, comment.slice(0, 1000)]);
    return null;
  });
  if (r.ok) refresh();
  return r;
}

/** Solo si el admin activó "la pareja puede editar invitados" (lo impone la RLS). */
export async function clientSaveGroupAction(weddingId: string, raw: unknown): Promise<ActionResult<string>> {
  const parsed = guestGroupInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: errorText("INVALID") };
  const r = await asUser(async (tx) => {
    const [w] = await tx.query<{ country_code: string }>(`select country_code from public.weddings where id = $1`, [weddingId]);
    if (!w) throw new Error("FORBIDDEN");
    return saveGroup(tx, weddingId, { ...parsed.data, waConsent: undefined }, w.country_code as CountryCode, { keepPeople: true });
  });
  if (r.ok) refresh();
  return r;
}

export async function setPhotoHiddenAction(photoId: string, hidden: boolean): Promise<ActionResult> {
  const r = await asUser(async (tx) => {
    const rows = await tx.query(`update public.photos set is_hidden = $2 where id = $1 returning id`, [photoId, hidden]);
    if (!rows.length) throw new Error("FORBIDDEN");
    return null;
  });
  if (r.ok) refresh();
  return r;
}
