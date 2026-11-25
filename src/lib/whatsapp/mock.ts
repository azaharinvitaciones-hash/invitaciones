import "server-only";
import { randomUUID } from "node:crypto";
import type { MessagingProvider, SendResult, SendTemplateInput } from "./provider";

/**
 * Proveedor simulado (desarrollo y mientras no exista la cuenta de WhatsApp Business).
 * No envía nada. Registra el mensaje y, para que el panel se vea "vivo", simula después
 * los estados entregado → leído como si llegaran por el webhook.
 * Números que terminan en 0000 fallan (para probar errores).
 */
export class MockProvider implements MessagingProvider {
  readonly name = "mock" as const;

  private async simulate(to: string, label: string): Promise<SendResult> {
    if (to.replace(/\D/g, "").endsWith("0000")) return { ok: false, error: "131026: número sin WhatsApp (simulado)", retryable: false };
    const waId = `wamid.mock.${randomUUID()}`;
    console.info(`[whatsapp:mock] → ${to} · ${label}`);
    if (process.env.WHATSAPP_MOCK_AUTOSTATUS !== "0") {
      const { recordStatusEvents } = await import("./dispatch");
      setTimeout(() => void recordStatusEvents([{ waId, status: "delivered", at: new Date() }]).catch(() => {}), 1500);
      setTimeout(() => void recordStatusEvents([{ waId, status: "read", at: new Date() }]).catch(() => {}), 5000);
    }
    return { ok: true, waId };
  }

  sendTemplate(input: SendTemplateInput) {
    return this.simulate(input.to, `plantilla ${input.template} (${input.params.join(" | ")})`);
  }

  sendText(input: { to: string; body: string }) {
    return this.simulate(input.to, `texto: ${input.body.slice(0, 80)}`);
  }
}
