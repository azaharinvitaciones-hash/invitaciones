import { es, type InvitationDict, type Messages } from "./es";
import { invitationEn } from "./invitation-en";

export const LOCALES = ["es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

const dictionaries: Record<Locale, Messages> = { es };

export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

/** Idiomas de la invitación (lo que ve el invitado): español y, como segundo idioma, inglés. */
export const INVITATION_LANGS = ["es", "en"] as const;
export type InvitationLang = (typeof INVITATION_LANGS)[number];
export type InvitationMessages = InvitationDict;

export function getInvitationMessages(lang?: string | null): InvitationMessages {
  return lang === "en" ? invitationEn : es.invitation;
}

export type { Messages };
