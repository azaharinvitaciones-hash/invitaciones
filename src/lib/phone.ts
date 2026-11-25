import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

export type PhoneResult =
  | { ok: true; e164: string; country: CountryCode | undefined }
  | { ok: false; error: "empty" | "invalid" };

/**
 * Normaliza un teléfono a E.164 usando el país de la boda cuando no trae prefijo.
 * Acepta formatos comunes: "300 123 4567", "+57 300-123-4567", "0057 3001234567", "(55) 1234 5678".
 */
export function toE164(raw: string | null | undefined, defaultCountry: CountryCode): PhoneResult {
  const value = (raw ?? "").trim();
  if (!value) return { ok: false, error: "empty" };
  const cleaned = value.replace(/^00/, "+").replace(/[^\d+]/g, "");
  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) return { ok: false, error: "invalid" };
  return { ok: true, e164: parsed.number, country: parsed.country };
}
