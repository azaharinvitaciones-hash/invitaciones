/** Plantillas de WhatsApp: los parámetros {{1}}, {{2}}…, el botón y los enlaces wa.me del plan B. */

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
  /** Enlace completo de la invitación. */
  link: string;
  /** Lo que va después del dominio, sin "/" inicial: "i/<token>". */
  path?: string;
  /** Fecha de la boda en español: "14 de marzo de 2027". */
  eventDate?: string;
  deadline?: string;
  /** Texto libre del mensaje personalizado (variable "mensaje"). */
  message?: string;
};

export const INVITATION_TEMPLATE_NAME = "invitacion_boda";

/**
 * Plantilla de Meta para el mensaje personalizado. El enlace de la invitación va fijo
 * en la plantilla ({{3}}), así que llega siempre, sin importar lo que se escriba.
 */
export const CUSTOM_TEMPLATE_NAME = "mensaje_personalizado";
export const CUSTOM_MESSAGE_MAX = 700;

/** Reemplaza {nombre} y {pareja} en el texto que escribe el staff. */
export function personalize(message: string, v: { groupName: string; coupleTitle: string }): string {
  return message
    .replace(/\{nombre\}/gi, () => v.groupName)
    .replace(/\{pareja\}/gi, () => v.coupleTitle)
    .trim();
}

/** Meta rechaza parámetros con saltos de línea, tabulaciones o más de 4 espacios seguidos. */
export function toMetaParam(text: string): string {
  return text.replace(/\s*[\r\n]+\s*/g, " ").replace(/\t/g, " ").replace(/ {4,}/g, "   ").trim();
}

function valueOf(name: string, v: TemplateVars): string {
  const map: Record<string, string | undefined> = {
    nombre_grupo: v.groupName,
    pareja: v.coupleTitle,
    fecha_boda: v.eventDate,
    fecha_limite: v.deadline,
    mensaje: v.message,
    enlace: v.link,
    ruta_invitacion: v.path?.replace(/^\/+/, ""),
  };
  return map[name] ?? "";
}

/** Parámetros en el orden que declara la plantilla (`wa_templates.variables`). */
export function paramsFor(variables: string[], v: TemplateVars): string[] {
  return variables.map((name) => valueOf(name, v));
}

/** Parámetro del botón URL dinámico (índice 0), o null si la plantilla no tiene botón. */
export function buttonFor(variable: string | null | undefined, v: TemplateVars): string | null {
  return variable ? valueOf(variable, v) || null : null;
}

/** Texto para enviar a mano: si el enlace va en un botón, se agrega al final (wa.me no tiene botones). */
export function manualText(tpl: { body_preview: string; variables: string[] }, v: TemplateVars): string {
  const body = renderTemplate(tpl.body_preview, paramsFor(tpl.variables, v));
  return body.includes(v.link) ? body : `${body}\n\n${v.link}`;
}
