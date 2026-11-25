import "server-only";
import { cache } from "react";
import { createHash } from "node:crypto";
import { invitationSchema, type Invitation, type RsvpErrorCode, type RsvpPayload } from "@/invitation/types";
import { guestRpc, RpcError } from "./backend";

/** Formato del token: base64url de ≥128 bits. Filtra basura antes de tocar la base. */
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
export const isPlausibleToken = (t: string) => TOKEN_RE.test(t);

function parse(raw: unknown): Invitation | null {
  if (!raw) return null;
  const parsed = invitationSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("[invitation] respuesta inesperada de get_invitation", parsed.error.issues);
    throw new Error("INVITATION_SHAPE");
  }
  return parsed.data;
}

/** Deduplicado por request (página, metadata e imagen OG la piden). */
export const getInvitation = cache(async (token: string): Promise<Invitation | null> => {
  if (!isPlausibleToken(token)) return null;
  return parse(await guestRpc({ fn: "get_invitation", args: { p_token: token } }));
});

export type SubmitResult = { ok: true; invitation: Invitation } | { ok: false; code: RsvpErrorCode };

export async function submitRsvp(token: string, payload: RsvpPayload, ip: string | null): Promise<SubmitResult> {
  if (!isPlausibleToken(token)) return { ok: false, code: "INVALID_TOKEN" };
  try {
    const raw = await guestRpc({
      fn: "submit_rsvp",
      args: { p_token: token, p_payload: payload, p_ip_hash: ip ? hashIp(ip) : null },
    });
    const invitation = parse(raw);
    return invitation ? { ok: true, invitation } : { ok: false, code: "INVALID_TOKEN" };
  } catch (err) {
    if (err instanceof RpcError) return { ok: false, code: err.code as RsvpErrorCode };
    console.error("[rsvp]", err);
    return { ok: false, code: "UNKNOWN" };
  }
}

export async function recordView(token: string, device: string | null): Promise<void> {
  if (!isPlausibleToken(token)) return;
  try {
    await guestRpc({ fn: "record_invitation_view", args: { p_token: token, p_device: device } });
  } catch (err) {
    console.error("[view]", err);
  }
}

/** Nunca guardamos la IP: solo un hash con sal para limitar intentos. */
function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
