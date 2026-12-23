import { isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

export type PhoneResult =
  | { ok: true; e164: string; country: CountryCode | undefined }
  | { ok: false; error: "empty" | "invalid" };

/** Formato que exige Meta: internacional, solo dígitos. */
export const phoneDigits = (e164: string) => e164.replace(/\D/g, "");

/** Para mostrar: "+57 300 555 0001". Si no se puede interpretar, se devuelve tal cual. */
export function formatPhone(e164: string): string {
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}

/** País elegido en un selector → código válido, o undefined si no se reconoce. */
export function parseCountry(raw: string | null | undefined): CountryCode | undefined {
  return raw && isSupportedCountry(raw) ? raw : undefined;
}

/**
 * Normaliza un teléfono a E.164. Sin prefijo internacional hace falta el país (lo elige el usuario);
 * si no se indica, el número se rechaza: nunca se supone un país.
 * Acepta formatos comunes: "300 123 4567", "+57 300-123-4567", "0057 3001234567", "(55) 1234 5678".
 */
export function toE164(raw: string | null | undefined, defaultCountry?: CountryCode): PhoneResult {
  const value = (raw ?? "").trim();
  if (!value) return { ok: false, error: "empty" };
  const cleaned = value.replace(/^00/, "+").replace(/[^\d+]/g, "");
  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) return { ok: false, error: "invalid" };
  return { ok: true, e164: parsed.number, country: parsed.country };
}
