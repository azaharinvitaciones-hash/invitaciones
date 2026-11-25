/**
 * Fechas y horas SIEMPRE en la zona del evento: un invitado en Miami ve la hora de Bogotá,
 * con la zona indicada explícitamente.
 */
const LOCALE_MAP: Record<string, string> = { es: "es", en: "en-US" };
const loc = (lang: string) => LOCALE_MAP[lang] ?? "es";

export function formatLongDate(iso: string, timeZone: string, lang = "es"): string {
  return new Intl.DateTimeFormat(loc(lang), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }).format(
    new Date(iso),
  );
}

export function formatShortDate(iso: string, timeZone: string, lang = "es"): string {
  return new Intl.DateTimeFormat(loc(lang), { day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(iso));
}

/** "24 · 04 · 2027" */
export function formatDotDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone }).formatToParts(
    new Date(iso),
  );
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} · ${get("month")} · ${get("year")}`;
}

export function formatTime(iso: string, timeZone: string, lang = "es"): string {
  // En Latinoamérica se usa el reloj de 12 horas: "4:00 p. m."
  return new Intl.DateTimeFormat(loc(lang), { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(
    new Date(iso),
  );
}

/** "hora de Colombia", "hora central" (calculada en la fecha del evento). */
export function timeZoneLabel(timeZone: string, atIso: string, lang = "es"): string {
  try {
    const part = new Intl.DateTimeFormat(loc(lang), { timeZone, timeZoneName: "longGeneric" })
      .formatToParts(new Date(atIso))
      .find((p) => p.type === "timeZoneName");
    return (part?.value ?? timeZone).replace(" estándar", "");
  } catch {
    return timeZone;
  }
}

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number; done: boolean };

export function countdownParts(targetIso: string, now: number): CountdownParts {
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const s = Math.floor(diff / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    done: diff === 0,
  };
}
