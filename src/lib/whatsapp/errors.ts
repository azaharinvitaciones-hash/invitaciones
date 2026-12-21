/** Errores de Meta → qué hacer y qué mostrar. No se muestra el texto original (viene en inglés). */
export type MetaErrorInfo = { message: string; retryable: boolean };

const TEMPORARY = "WhatsApp está saturado o limitó los envíos. Se reintentará solo.";
const TOKEN = "El token de acceso de WhatsApp venció o no es válido. Genera uno nuevo y actualízalo en Vercel.";
const PERMISSION = "La app no tiene permiso para enviar desde este número. Revisa los permisos del usuario del sistema en Meta.";

const KNOWN: Record<string, MetaErrorInfo> = {
  "0": { message: TOKEN, retryable: false },
  "190": { message: TOKEN, retryable: false },
  "3": { message: PERMISSION, retryable: false },
  "10": { message: PERMISSION, retryable: false },
  "200": { message: PERMISSION, retryable: false },
  "1": { message: "WhatsApp tuvo un problema temporal. Se reintentará solo.", retryable: true },
  "2": { message: "WhatsApp no está disponible en este momento. Se reintentará solo.", retryable: true },
  "4": { message: TEMPORARY, retryable: true },
  "80007": { message: TEMPORARY, retryable: true },
  "130429": { message: TEMPORARY, retryable: true },
  "131048": { message: TEMPORARY, retryable: true },
  "131056": { message: TEMPORARY, retryable: true },
  "131000": { message: "WhatsApp tuvo un error interno. Se reintentará solo.", retryable: true },
  "131016": { message: "WhatsApp no está disponible en este momento. Se reintentará solo.", retryable: true },
  "133004": { message: "WhatsApp no está disponible en este momento. Se reintentará solo.", retryable: true },
  "33": { message: "El identificador del número de WhatsApp no existe o fue eliminado.", retryable: false },
  "100": { message: "Meta rechazó los datos del mensaje. Revisa la plantilla y el identificador del número.", retryable: false },
  "368": { message: "La cuenta de WhatsApp está bloqueada temporalmente por incumplir políticas. Revísala en Meta.", retryable: false },
  "130497": { message: "La cuenta no puede enviar mensajes al país de este invitado.", retryable: false },
  "131008": { message: "Falta un dato obligatorio en el mensaje.", retryable: false },
  "131009": { message: "Un dato del mensaje no es válido.", retryable: false },
  "131021": { message: "El número del invitado es el mismo que envía.", retryable: false },
  "131026": { message: "No se pudo entregar: el número no tiene WhatsApp o no puede recibir este mensaje.", retryable: false },
  "131030": { message: "El número no está en la lista de prueba de Meta. Agrégalo o usa el número definitivo.", retryable: false },
  "131031": { message: "La cuenta de WhatsApp está bloqueada. Revísala en Meta.", retryable: false },
  "131042": { message: "Hay un problema con el método de pago de la cuenta de WhatsApp en Meta.", retryable: false },
  "131047": { message: "Pasaron más de 24 h desde su último mensaje: solo se puede escribir con una plantilla.", retryable: false },
  "131049": { message: "Meta no lo entregó para no saturar al invitado con mensajes de marketing. Espera al menos un día antes de reintentar.", retryable: false },
  "131050": { message: "El invitado desactivó los mensajes de marketing en su WhatsApp.", retryable: false },
  "131051": { message: "Ese tipo de mensaje no es compatible.", retryable: false },
  "132000": { message: "La cantidad de datos no coincide con la plantilla aprobada en Meta.", retryable: false },
  "132001": { message: "La plantilla no existe en Meta con ese nombre e idioma, o aún no está aprobada.", retryable: false },
  "132005": { message: "El texto de la plantilla quedó demasiado largo.", retryable: false },
  "132007": { message: "La plantilla incumple una política de WhatsApp.", retryable: false },
  "132012": { message: "Los datos no tienen el formato que espera la plantilla.", retryable: false },
  "132015": { message: "Meta pausó la plantilla por baja calidad.", retryable: false },
  "132016": { message: "Meta deshabilitó la plantilla por baja calidad.", retryable: false },
  "133010": { message: "El número de WhatsApp no está registrado en la Cloud API.", retryable: false },
};

export function describeMetaError(code: string | number | null | undefined, httpStatus?: number): MetaErrorInfo {
  const key = code === null || code === undefined ? "" : String(code);
  if (KNOWN[key]) return KNOWN[key];
  if (httpStatus === 401) return { message: TOKEN, retryable: false };
  if (httpStatus === 429) return { message: TEMPORARY, retryable: true };
  if (httpStatus !== undefined && httpStatus >= 500) return { message: "WhatsApp no está disponible en este momento. Se reintentará solo.", retryable: true };
  return { message: `WhatsApp rechazó el mensaje${key ? ` (código ${key})` : ""}.`, retryable: false };
}

export const UNCERTAIN_CODE = "SIN_CONFIRMAR";
export const UNCERTAIN_MESSAGE = "No sabemos si WhatsApp recibió este mensaje. Revísalo antes de reenviarlo.";
