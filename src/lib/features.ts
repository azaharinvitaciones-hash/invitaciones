/**
 * Features por boda. Fuente de verdad: columna `weddings.features`, calculada en Postgres
 * (plan.features || addons.features_patch || feature_overrides). Este módulo replica el
 * cálculo para vistas previas en el admin y centraliza los chequeos en servidor y UI.
 */
export const BOOLEAN_FEATURES = [
  "named_passes",
  "qr_checkin",
  "wa_reminders",
  "menu_allergies",
  "gallery",
  "save_the_date",
  "tables",
  "itinerary",
  "photo_album",
  "wa_inbox",
  "second_language",
  "vertical_video",
  "express_delivery",
  "express_round",
] as const;

export type BooleanFeature = (typeof BOOLEAN_FEATURES)[number];
export type ExportLevel = "basica" | "completa";

export type Features = Record<BooleanFeature, boolean> & {
  export_level: ExportLevel;
  design_rounds: number;
  online_months: number;
  max_client_users: number;
};

export type FeatureKey = keyof Features;

export const DEFAULT_FEATURES: Features = {
  named_passes: false,
  qr_checkin: false,
  wa_reminders: false,
  menu_allergies: false,
  gallery: false,
  save_the_date: false,
  tables: false,
  itinerary: false,
  photo_album: false,
  wa_inbox: false,
  second_language: false,
  vertical_video: false,
  express_delivery: false,
  express_round: false,
  export_level: "basica",
  design_rounds: 1,
  online_months: 6,
  max_client_users: 2,
};

type Json = Record<string, unknown>;

/** Igual que `compute_wedding_features` en SQL: merge superficial en orden. */
export function computeFeatures(planFeatures: Json, addonPatches: Json[] = [], overrides: Json = {}): Features {
  const merged: Json = { ...planFeatures };
  for (const patch of addonPatches) Object.assign(merged, patch);
  Object.assign(merged, overrides);
  return normalizeFeatures(merged);
}

/** Completa valores faltantes y descarta tipos inválidos. */
export function normalizeFeatures(raw: unknown): Features {
  const src = (raw && typeof raw === "object" ? raw : {}) as Json;
  const out: Features = { ...DEFAULT_FEATURES };
  for (const key of BOOLEAN_FEATURES) {
    if (typeof src[key] === "boolean") out[key] = src[key];
  }
  if (src.export_level === "basica" || src.export_level === "completa") out.export_level = src.export_level;
  for (const key of ["design_rounds", "online_months", "max_client_users"] as const) {
    const v = src[key];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[key] = v;
  }
  return out;
}

/** Igual que `feature_enabled` en SQL. */
export function isFeatureEnabled(features: Features, key: FeatureKey): boolean {
  const v = features[key];
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v > 0;
  return Boolean(v); // export_level: "basica" y "completa" cuentan como incluidas
}

export class FeatureNotIncludedError extends Error {
  constructor(public readonly feature: FeatureKey) {
    super(`FEATURE_NOT_INCLUDED:${feature}`);
    this.name = "FeatureNotIncludedError";
  }
}

/** Para Server Actions y Route Handlers: lanza si la boda no incluye la función. */
export function requireFeature(features: Features, key: FeatureKey): void {
  if (!isFeatureEnabled(features, key)) throw new FeatureNotIncludedError(key);
}
