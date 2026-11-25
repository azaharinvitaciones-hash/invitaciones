"use client";

import { createContext, use, type ReactNode } from "react";
import { getInvitationMessages } from "@/i18n";

const LangContext = createContext<string>("es");

export function LangProvider({ lang, children }: { lang: string; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

/** Idioma y textos de la invitación en componentes de cliente. */
export const useInvLang = () => use(LangContext);
export const useInvT = () => getInvitationMessages(use(LangContext));
