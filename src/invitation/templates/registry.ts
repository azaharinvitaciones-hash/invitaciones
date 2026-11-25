import type { TemplateDefinition } from "./types";
import { marfil } from "./sobre-marfil";
import { jardin } from "./jardin-botanico";
import { editorial, mediterraneo, noche, terracota } from "./variants";

/** Plantillas programadas. El código debe coincidir con `templates.code` en la base. */
const TEMPLATES: Record<string, TemplateDefinition> = {
  [marfil.code]: marfil,
  [jardin.code]: jardin,
  [noche.code]: noche,
  [terracota.code]: terracota,
  [mediterraneo.code]: mediterraneo,
  [editorial.code]: editorial,
};

export const PROGRAMMED_TEMPLATES = Object.keys(TEMPLATES);

export function getTemplate(code: string | null | undefined): TemplateDefinition {
  return (code && TEMPLATES[code]) || marfil;
}

export function getPalette(tpl: TemplateDefinition, key: string | null | undefined) {
  return (key && tpl.palettes[key]) || tpl.palettes[tpl.defaultPalette]!;
}
