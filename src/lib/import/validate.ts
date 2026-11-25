import type { CountryCode } from "libphonenumber-js";
import { toE164 } from "@/lib/phone";

/**
 * Validación de importación de invitados (pura: corre igual en el navegador y en el servidor).
 * Una fila = un grupo/familia (una invitación).
 */
export const IMPORT_FIELDS = ["display_name", "phone", "email", "seats", "people", "tags", "table", "language", "notes"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ColumnMapping = Partial<Record<ImportField, number | null>>;

export type ErrorCode =
  | "name_required"
  | "seats_empty"
  | "seats_invalid"
  | "seats_less_than_people"
  | "phone_invalid"
  | "phone_dup_file"
  | "phone_dup_existing";
export type WarningCode =
  | "no_phone"
  | "email_invalid"
  | "seats_from_people"
  | "name_from_people"
  | "name_dup_file"
  | "name_dup_existing";

export type NormalizedGroup = {
  display_name: string;
  phone_e164: string | null;
  email: string | null;
  seats_allocated: number;
  people: string[];
  tags: string[];
  table: string | null;
  language: "es" | "en" | null;
  internal_notes: string | null;
};

export type RowResult = {
  /** Número de fila como lo ve la persona en Excel (encabezado = 1) */
  line: number;
  data: NormalizedGroup | null;
  errors: { code: ErrorCode; ref?: number }[];
  warnings: { code: WarningCode; ref?: number }[];
};

export type ValidationResult = {
  rows: RowResult[];
  valid: number;
  withErrors: number;
  withWarnings: number;
  totalSeats: number;
};

const SYNONYMS: Record<ImportField, string[]> = {
  display_name: ["grupo", "nombre del grupo", "nombre grupo", "nombre", "invitado", "invitados", "familia", "invitacion", "name", "group"],
  phone: ["telefono", "celular", "whatsapp", "movil", "cel", "phone", "numero", "telefono whatsapp"],
  email: ["correo", "email", "e-mail", "mail", "correo electronico"],
  seats: ["cupos", "pases", "lugares", "cantidad", "numero de personas", "n personas", "seats", "passes", "#"],
  people: ["personas", "nombres", "integrantes", "acompanantes", "asistentes", "people", "guests"],
  tags: ["etiquetas", "etiqueta", "lado", "categoria", "tags", "tag", "relacion"],
  table: ["mesa", "table"],
  language: ["idioma", "language", "lengua"],
  notes: ["notas", "nota", "observaciones", "comentarios", "notes"],
};

export function normalizeHeader(h: string): string {
  return h
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9#@ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Propone el mapeo de columnas a partir de los encabezados. */
export function guessMapping(headers: string[]): ColumnMapping {
  const norm = headers.map(normalizeHeader);
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const idx = norm.findIndex((h, i) => !used.has(i) && SYNONYMS[field].includes(h));
    if (idx >= 0) {
      mapping[field] = idx;
      used.add(idx);
    }
  }
  // Segundo intento: coincidencia parcial ("Teléfono (WhatsApp)")
  for (const field of IMPORT_FIELDS) {
    if (mapping[field] !== undefined) continue;
    const idx = norm.findIndex((h, i) => !used.has(i) && SYNONYMS[field].some((s) => s.length > 3 && h.includes(s)));
    if (idx >= 0) {
      mapping[field] = idx;
      used.add(idx);
    }
  }
  return mapping;
}

const keyName = (s: string) => normalizeHeader(s).replace(/^(familia|flia|fam)\s+/, "");
const splitList = (s: string) =>
  s
    .split(/[;\n|]|,(?!\d)/)
    .map((x) => x.trim())
    .filter(Boolean);

function parseLanguage(v: string): "es" | "en" | null {
  const n = normalizeHeader(v);
  if (!n) return null;
  if (["es", "espanol", "spanish", "esp"].includes(n)) return "es";
  if (["en", "ingles", "english", "eng"].includes(n)) return "en";
  return null;
}

export function validateRows(
  rows: string[][],
  mapping: ColumnMapping,
  opts: { defaultCountry: CountryCode; existingPhones?: Iterable<string>; existingNames?: Iterable<string> },
): ValidationResult {
  const existingPhones = new Set(opts.existingPhones ?? []);
  const existingNames = new Set([...(opts.existingNames ?? [])].map(keyName));
  const seenPhones = new Map<string, number>();
  const seenNames = new Map<string, number>();
  const cell = (row: string[], f: ImportField) => {
    const i = mapping[f];
    return i === undefined || i === null ? "" : String(row[i] ?? "").trim();
  };

  const results: RowResult[] = [];
  rows.forEach((row, i) => {
    const line = i + 2;
    if (row.every((c) => !String(c ?? "").trim())) return; // fila vacía
    const errors: RowResult["errors"] = [];
    const warnings: RowResult["warnings"] = [];

    const people = splitList(cell(row, "people")).map((p) => p.slice(0, 120));
    let displayName = cell(row, "display_name").slice(0, 120);
    if (!displayName && people.length) {
      displayName = people.length === 1 ? people[0]! : `${people[0]} y acompañantes`;
      warnings.push({ code: "name_from_people" });
    }
    if (!displayName) errors.push({ code: "name_required" });

    let seats = 0;
    const rawSeats = cell(row, "seats");
    if (!rawSeats) {
      if (people.length) {
        seats = people.length;
        warnings.push({ code: "seats_from_people" });
      } else errors.push({ code: "seats_empty" });
    } else {
      const n = Number(rawSeats.replace(",", "."));
      if (!Number.isInteger(n) || n < 1 || n > 50) errors.push({ code: "seats_invalid" });
      else seats = n;
    }
    if (seats && people.length > seats) errors.push({ code: "seats_less_than_people" });

    let phone: string | null = null;
    const rawPhone = cell(row, "phone");
    if (rawPhone) {
      const r = toE164(rawPhone, opts.defaultCountry);
      if (!r.ok) errors.push({ code: "phone_invalid" });
      else phone = r.e164;
    } else warnings.push({ code: "no_phone" });
    // Duplicados: solo contra filas sin errores (una fila inválida no "reserva" su teléfono).
    if (phone) {
      if (existingPhones.has(phone)) errors.push({ code: "phone_dup_existing" });
      else if (seenPhones.has(phone)) errors.push({ code: "phone_dup_file", ref: seenPhones.get(phone) });
      else if (!errors.length) seenPhones.set(phone, line);
    }

    let email: string | null = cell(row, "email") || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      warnings.push({ code: "email_invalid" });
      email = null;
    }

    if (displayName) {
      const k = keyName(displayName);
      if (existingNames.has(k)) warnings.push({ code: "name_dup_existing" });
      else if (seenNames.has(k)) warnings.push({ code: "name_dup_file", ref: seenNames.get(k) });
      else seenNames.set(k, line);
    }

    const tags = [...new Set(splitList(cell(row, "tags")).map((t) => t.toLowerCase().slice(0, 40)))];
    results.push({
      line,
      errors,
      warnings,
      data: errors.length
        ? null
        : {
            display_name: displayName,
            phone_e164: phone,
            email,
            seats_allocated: seats,
            people,
            tags,
            table: cell(row, "table").slice(0, 60) || null,
            language: parseLanguage(cell(row, "language")),
            internal_notes: cell(row, "notes").slice(0, 1000) || null,
          },
    });
  });

  return {
    rows: results,
    valid: results.filter((r) => r.data).length,
    withErrors: results.filter((r) => r.errors.length).length,
    withWarnings: results.filter((r) => !r.errors.length && r.warnings.length).length,
    totalSeats: results.reduce((s, r) => s + (r.data?.seats_allocated ?? 0), 0),
  };
}
