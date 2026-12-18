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
  /** Texto libre del mensaje personalizado (variable "mensaje"). */
  message?: string;
};

/**
 * Plantilla de Meta para el mensaje personalizado. El enlace de la invitación va fijo
 * en la plantilla ({{3}}), así que llega siempre, sin importar lo que se escriba.
 */
export const CUSTOM_TEMPLATE_NAME = "mensaje_personalizado";
export const CUSTOM_MESSAGE_MAX = 700;

/** Reemplaza {nombre} y {pareja} en el texto que escribe el staff. */
export function personalize(message: string, v: { groupName: string; coupleTitle: string }): string {
  return message.replace(/\{nombre\}/gi, v.groupName).replace(/\{pareja\}/gi, v.coupleTitle).trim();
}

/** Meta rechaza parámetros con saltos de línea, tabulaciones o más de 4 espacios seguidos. */
export function toMetaParam(text: string): string {
  return text.replace(/\s*[\r\n]+\s*/g, " ").replace(/\t/g, " ").replace(/ {4,}/g, "   ").trim();
}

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
    mensaje: v.message ?? "",
  };
  return variables.map((name) => map[name] ?? "");
}
