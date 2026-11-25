import "server-only";

export type SendTemplateInput = { to: string; template: string; language: string; params: string[] };
export type SendResult = { ok: true; waId: string } | { ok: false; error: string; retryable: boolean };

export interface MessagingProvider {
  readonly name: "meta" | "mock";
  sendTemplate(input: SendTemplateInput): Promise<SendResult>;
  /** Texto libre: solo válido dentro de las 24 h desde el último mensaje del invitado (regla de Meta). */
  sendText(input: { to: string; body: string }): Promise<SendResult>;
}

let provider: MessagingProvider | undefined;

/** Meta Cloud API si hay credenciales (o WHATSAPP_PROVIDER=meta); si no, proveedor simulado. */
export async function getProvider(): Promise<MessagingProvider> {
  if (provider) return provider;
  const wantsMeta = process.env.WHATSAPP_PROVIDER === "meta" || (process.env.WHATSAPP_PROVIDER !== "mock" && process.env.WHATSAPP_ACCESS_TOKEN);
  if (wantsMeta) {
    const { MetaCloudProvider } = await import("./meta");
    provider = new MetaCloudProvider({
      token: process.env.WHATSAPP_ACCESS_TOKEN ?? "",
      phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? "",
      apiVersion: process.env.WHATSAPP_API_VERSION ?? "v23.0",
    });
  } else {
    const { MockProvider } = await import("./mock");
    provider = new MockProvider();
  }
  return provider;
}

export function providerName(): "meta" | "mock" {
  return process.env.WHATSAPP_PROVIDER === "meta" || (process.env.WHATSAPP_PROVIDER !== "mock" && process.env.WHATSAPP_ACCESS_TOKEN) ? "meta" : "mock";
}
