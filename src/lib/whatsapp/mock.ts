import "server-only";
import { randomUUID } from "node:crypto";
import { describeMetaError } from "./errors";
import type { MessagingProvider, SendResult, SendTemplateInput } from "./provider";

/**
 * Proveedor simulado (WHATSAPP_SEND_ENABLED distinto de "true"). No llama a Meta.
 * Para que el panel se vea "vivo", simula después entregado → leído como si llegaran por el webhook.
 * Números que terminan en 0000 fallan (para probar errores).
 */
export class MockProvider implements MessagingProvider {
  readonly name = "mock" as const;

  private async simulate(to: string, label: string): Promise<SendResult> {
    const digits = to.replace(/\D/g, "");
    if (digits.endsWith("0000")) {
      return { ok: false, error: `${describeMetaError(131026).message} (simulado)`, code: "131026", retryable: false, uncertain: false };
    }
    const waId = `wamid.mock.${randomUUID()}`;
    // Sin teléfono completo, nombres ni enlaces en los logs.
    console.info(`[whatsapp:simulado] …${digits.slice(-4)} · ${label}`);
    if (process.env.WHATSAPP_MOCK_AUTOSTATUS !== "0") {
      const { recordStatusEvents } = await import("./dispatch");
      setTimeout(() => void recordStatusEvents([{ waId, status: "delivered", at: new Date() }]).catch(() => {}), 1500);
      setTimeout(() => void recordStatusEvents([{ waId, status: "read", at: new Date() }]).catch(() => {}), 5000);
    }
    return { ok: true, waId };
  }

  sendTemplate(input: SendTemplateInput) {
    return this.simulate(input.to, `plantilla ${input.template}`);
  }

  sendText(input: { to: string; body: string }) {
    return this.simulate(input.to, "texto");
  }
}
