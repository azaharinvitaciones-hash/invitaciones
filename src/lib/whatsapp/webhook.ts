import { createHmac, timingSafeEqual } from "node:crypto";

/** Verifica X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(cuerpo crudo, app secret). */
export function verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=") || !appSecret) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex"), "hex");
  let given: Buffer;
  try {
    given = Buffer.from(header.slice(7), "hex");
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type StatusEvent = { waId: string; status: string; at: Date; errorCode?: string; errorDetail?: string };
export type InboundEvent = { phone: string; waId: string; body: string; at: Date; payload: unknown };

type MetaPayload = {
  entry?: {
    changes?: {
      value?: {
        statuses?: { id: string; status: string; timestamp: string; errors?: { code: number; title?: string; message?: string }[] }[];
        messages?: {
          id: string;
          from: string;
          timestamp: string;
          type: string;
          text?: { body: string };
          button?: { text: string };
          interactive?: { button_reply?: { title: string }; list_reply?: { title: string } };
        }[];
      };
    }[];
  }[];
};

/** Extrae estados y mensajes entrantes del payload de Meta (ignora lo que no entiende). */
export function parseWebhook(payload: unknown): { statuses: StatusEvent[]; inbound: InboundEvent[] } {
  const statuses: StatusEvent[] = [];
  const inbound: InboundEvent[] = [];
  for (const entry of (payload as MetaPayload)?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      for (const s of v.statuses ?? []) {
        const err = s.errors?.[0];
        statuses.push({
          waId: s.id,
          status: s.status,
          at: new Date(Number(s.timestamp) * 1000),
          errorCode: err ? String(err.code) : undefined,
          errorDetail: err ? (err.message ?? err.title) : undefined,
        });
      }
      for (const m of v.messages ?? []) {
        const body =
          m.text?.body ??
          m.button?.text ??
          m.interactive?.button_reply?.title ??
          m.interactive?.list_reply?.title ??
          `[${m.type}]`;
        inbound.push({ phone: `+${m.from.replace(/\D/g, "")}`, waId: m.id, body, at: new Date(Number(m.timestamp) * 1000), payload: m });
      }
    }
  }
  return { statuses, inbound };
}
