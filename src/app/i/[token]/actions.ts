"use server";

import { headers } from "next/headers";
import { rsvpPayloadSchema } from "@/invitation/types";
import { recordView, submitRsvp, type SubmitResult } from "@/lib/invitation/data";

export async function submitRsvpAction(token: string, payload: unknown): Promise<SubmitResult> {
  const parsed = rsvpPayloadSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, code: "INVALID_PAYLOAD" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return submitRsvp(String(token), parsed.data, ip);
}

export async function recordViewAction(token: string, device: string): Promise<void> {
  await recordView(String(token), device === "mobile" || device === "desktop" ? device : null);
}
