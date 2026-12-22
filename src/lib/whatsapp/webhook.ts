import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { describeMetaError } from "./errors";

/** Verifica X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(cuerpo crudo, app secret). */
export function verifySignature(rawBody: string | Uint8Array, header: string | null, appSecret: string): boolean {
  if (!appSecret || !header || !/^sha256=[0-9a-f]{64}$/i.test(header)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return timingSafeEqual(Buffer.from(header.slice(7), "hex"), expected);
}

/**
 * Forma del aviso, solo con nombres de campos (nunca valores): sirve para diagnosticar
 * cuando Meta manda algo que no reconocemos, sin registrar teléfonos ni textos.
 */
export function webhookShape(payload: unknown): string {
  const keys = (o: unknown) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o).sort().join(",") : typeof o);
  const p = payload as { object?: unknown; entry?: { changes?: { field?: unknown; value?: Record<string, unknown> }[] }[] } | null;
  const parts = [`object=${typeof p?.object === "string" ? p.object : "?"}`];
  for (const e of Array.isArray(p?.entry) ? p.entry : []) {
    for (const c of Array.isArray(e?.changes) ? e.changes : []) {
      const v = c?.value ?? {};
      const first = (k: string) => (Array.isArray(v[k]) ? keys((v[k] as unknown[])[0]) : null);
      parts.push(
        [`campo=${typeof c?.field === "string" ? c.field : "?"}`, `value=[${keys(v)}]`, first("messages") && `mensaje=[${first("messages")}]`, first("statuses") && `estado=[${first("statuses")}]`]
          .filter(Boolean)
          .join(" "),
      );
    }
  }
  return parts.join(" | ");
}

/** Respuesta a la verificación de Meta (GET). null = rechazar. */
export function verifyChallenge(params: URLSearchParams, verifyToken: string): string | null {
  const token = params.get("hub.verify_token");
  if (!verifyToken || !token || params.get("hub.mode") !== "subscribe") return null;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(token), hash(verifyToken)) ? (params.get("hub.challenge") ?? "") : null;
}

export type StatusEvent = {
  waId: string;
  status: string;
  at: Date;
  errorCode?: string;
  /** Ya en español. */
  errorDetail?: string;
  /** Nuestro ID (biz_opaque_callback_data). */
  ref?: string;
};
export type InboundEvent = { phone: string; waId: string; body: string; at: Date; payload: unknown };

type MetaPayload = {
  entry?: {
    id?: string;
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string };
        statuses?: { id: string; status: string; timestamp: string; biz_opaque_callback_data?: string; errors?: { code: number }[] }[];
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

const toDate = (timestamp: string | undefined) => {
  const n = Number(timestamp);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000) : new Date();
};

/**
 * Extrae estados y mensajes entrantes del payload de Meta (ignora lo que no entiende).
 * Con `own`, descarta los eventos de otra cuenta u otro número de la misma app.
 */
export function parseWebhook(
  payload: unknown,
  own: { phoneNumberId?: string; businessAccountId?: string } = {},
): { statuses: StatusEvent[]; inbound: InboundEvent[]; ignored: { account: string | null; number: string | null }[] } {
  const statuses: StatusEvent[] = [];
  /** Cambios descartados por ser de otra cuenta u otro número (solo identificadores, para diagnosticar). */
  const ignored: { account: string | null; number: string | null }[] = [];
  const inbound: InboundEvent[] = [];
  const entries = (payload as MetaPayload | null)?.entry;
  for (const entry of Array.isArray(entries) ? entries : []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      const number = v.metadata?.phone_number_id;
      if ((own.businessAccountId && entry.id && entry.id !== own.businessAccountId) || (own.phoneNumberId && number && number !== own.phoneNumberId)) {
        ignored.push({ account: entry.id ?? null, number: number ?? null });
        continue;
      }
      for (const s of v.statuses ?? []) {
        if (!s.id || !s.status) continue;
        const code = s.errors?.[0]?.code;
        statuses.push({
          waId: s.id,
          status: s.status,
          at: toDate(s.timestamp),
          errorCode: code === undefined ? undefined : String(code),
          errorDetail: s.status === "failed" ? describeMetaError(code).message.replace(" Se reintentará solo.", " Puedes reintentarlo.") : undefined,
          ref: s.biz_opaque_callback_data,
        });
      }
      for (const m of v.messages ?? []) {
        if (!m.id || !m.from) continue;
        const body =
          m.text?.body ??
          m.button?.text ??
          m.interactive?.button_reply?.title ??
          m.interactive?.list_reply?.title ??
          `[${m.type}]`;
        inbound.push({ phone: `+${m.from.replace(/\D/g, "")}`, waId: m.id, body, at: toDate(m.timestamp), payload: m });
      }
    }
  }
  return { statuses, inbound, ignored };
}
