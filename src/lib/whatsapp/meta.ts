import "server-only";
import type { MessagingProvider, SendResult, SendTemplateInput } from "./provider";

/** WhatsApp Cloud API (Meta). Documentación: developers.facebook.com/docs/whatsapp/cloud-api */
export class MetaCloudProvider implements MessagingProvider {
  readonly name = "meta" as const;
  constructor(private readonly cfg: { token: string; phoneNumberId: string; apiVersion: string }) {}

  private async post(body: object): Promise<SendResult> {
    if (!this.cfg.token || !this.cfg.phoneNumberId) return { ok: false, error: "WhatsApp no configurado", retryable: false };
    try {
      const res = await fetch(`https://graph.facebook.com/${this.cfg.apiVersion}/${this.cfg.phoneNumberId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.cfg.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { code?: number; message?: string } };
      if (res.ok && json.messages?.[0]?.id) return { ok: true, waId: json.messages[0].id };
      const code = json.error?.code;
      // 130429/131048/131056: límites de envío → reintentar más tarde. 5xx también.
      const retryable = res.status >= 500 || res.status === 429 || [130429, 131048, 131056, 4, 80007].includes(code ?? 0);
      return { ok: false, error: `${code ?? res.status}: ${json.error?.message ?? "error"}`, retryable };
    } catch (err) {
      return { ok: false, error: (err as Error).message, retryable: true };
    }
  }

  sendTemplate(input: SendTemplateInput) {
    return this.post({
      to: input.to.replace(/\D/g, ""),
      type: "template",
      template: {
        name: input.template,
        language: { code: input.language },
        components: input.params.length ? [{ type: "body", parameters: input.params.map((text) => ({ type: "text", text })) }] : [],
      },
    });
  }

  sendText(input: { to: string; body: string }) {
    return this.post({ to: input.to.replace(/\D/g, ""), type: "text", text: { body: input.body, preview_url: true } });
  }
}
