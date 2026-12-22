import "server-only";

/**
 * Configuración de WhatsApp Cloud API. ÚNICO lugar que lee estas variables (solo servidor, nunca NEXT_PUBLIC_).
 * Se leen en cada llamada para no dejar secretos en variables de módulo.
 */
export type SendMode =
  /** WHATSAPP_SEND_ENABLED no es "true": se simula, no se llama a Meta. */
  | "simulated"
  /** Envíos reales. */
  | "live"
  /** Activado pero faltan credenciales: no se envía ni se simula. */
  | "misconfigured";

/** Versión vigente de Graph API (4 nov 2026). Cambios: developers.facebook.com/docs/graph-api/changelog */
export const DEFAULT_GRAPH_VERSION = "v27.0";
export const DEFAULT_DAILY_LIMIT = 5;

/** Sin espacios ni comillas pegadas por error al copiar el valor en Vercel. */
const env = (name: string) => (process.env[name] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();

export function parseDailyLimit(raw: string | undefined): number {
  const v = (raw ?? "").trim();
  // Un valor mal escrito nunca debe abrir el límite: se usa el prudente.
  return /^\d{1,6}$/.test(v) ? Number(v) : DEFAULT_DAILY_LIMIT;
}

export function whatsappConfig() {
  const version = env("WHATSAPP_GRAPH_VERSION");
  return {
    accessToken: env("WHATSAPP_ACCESS_TOKEN"),
    phoneNumberId: env("WHATSAPP_PHONE_NUMBER_ID"),
    businessAccountId: env("WHATSAPP_BUSINESS_ACCOUNT_ID"),
    appSecret: env("META_APP_SECRET"),
    verifyToken: env("WHATSAPP_WEBHOOK_VERIFY_TOKEN"),
    graphVersion: /^v\d+\.\d+$/.test(version) ? version : DEFAULT_GRAPH_VERSION,
    dailyLimit: parseDailyLimit(process.env.WHATSAPP_DAILY_LIMIT),
    sendEnabled: env("WHATSAPP_SEND_ENABLED").toLowerCase() === "true",
  };
}

export function sendMode(): SendMode {
  const c = whatsappConfig();
  if (!c.sendEnabled) return "simulated";
  return c.accessToken && /^\d+$/.test(c.phoneNumberId) ? "live" : "misconfigured";
}
