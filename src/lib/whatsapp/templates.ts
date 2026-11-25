/** Plantillas de WhatsApp: los parámetros {{1}}, {{2}}… y los enlaces wa.me del plan B. */

export function renderTemplate(body: string, params: string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (m, n: string) => params[Number(n) - 1] ?? m);
}

/** wa.me exige el número sin "+" ni espacios. */
export function waMeLink(phoneE164: string | null, text: string): string {
  const digits = (phoneE164 ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export type TemplateVars = {
  groupName: string;
  coupleTitle: string;
  link: string;
  deadline?: string;
};

/**
 * Parámetros en el orden que declara la plantilla (`wa_templates.variables`):
 * ["nombre_grupo", "pareja", "enlace"] o ["nombre_grupo", "pareja", "fecha_limite", "enlace"].
 */
export function paramsFor(variables: string[], v: TemplateVars): string[] {
  const map: Record<string, string> = {
    nombre_grupo: v.groupName,
    pareja: v.coupleTitle,
    enlace: v.link,
    fecha_limite: v.deadline ?? "",
  };
  return variables.map((name) => map[name] ?? "");
}
