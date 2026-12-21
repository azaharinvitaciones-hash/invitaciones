import "server-only";
import { whatsappConfig } from "./config";

export type SendTemplateInput = {
  to: string;
  template: string;
  language: string;
  /** Parámetros del cuerpo, en orden. */
  params: string[];
  /** Parte final de la URL del botón (índice 0), sin "/" inicial. */
  button?: string | null;
  /** ID nuestro del mensaje: Meta lo devuelve en cada estado del webhook. */
  ref?: string;
};
export type SendResult =
  | { ok: true; waId: string }
  | {
      ok: false;
      error: string;
      code: string | null;
      /** Temporal: se puede reintentar sin riesgo de duplicar. */
      retryable: boolean;
      /** No hubo respuesta: Meta pudo haberlo recibido. Nunca se reintenta solo. */
      uncertain: boolean;
    };

export interface MessagingProvider {
  readonly name: "meta" | "mock";
  sendTemplate(input: SendTemplateInput): Promise<SendResult>;
  /** Texto libre: solo válido dentro de las 24 h desde el último mensaje del invitado (regla de Meta). */
  sendText(input: { to: string; body: string }): Promise<SendResult>;
}

/** Quien llama decide según `sendMode()` o según cómo se encoló el mensaje (`messages.simulated`). */
export async function getProvider(kind: "meta" | "mock"): Promise<MessagingProvider> {
  if (kind === "mock") {
    const { MockProvider } = await import("./mock");
    return new MockProvider();
  }
  const { MetaCloudProvider } = await import("./meta");
  const c = whatsappConfig();
  // Última barrera: sin WHATSAPP_SEND_ENABLED=true no hay forma de construir el cliente real.
  if (!c.sendEnabled) throw new Error("WHATSAPP_DISABLED");
  return new MetaCloudProvider({ token: c.accessToken, phoneNumberId: c.phoneNumberId, apiVersion: c.graphVersion });
}
