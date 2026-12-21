import "server-only";
import { phoneDigits } from "@/lib/phone";
import { describeMetaError, UNCERTAIN_CODE, UNCERTAIN_MESSAGE } from "./errors";
import type { MessagingProvider, SendResult, SendTemplateInput } from "./provider";

/** Cuerpo exacto que se envía a Meta para una plantilla. */
export function templatePayload(input: SendTemplateInput) {
  const components: object[] = [];
  if (input.params.length) components.push({ type: "body", parameters: input.params.map((text) => ({ type: "text", text })) });
  if (input.button) {
    components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: input.button.replace(/^\/+/, "") }] });
  }
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: phoneDigits(input.to),
    type: "template",
    template: { name: input.template, language: { code: input.language }, components },
    ...(input.ref ? { biz_opaque_callback_data: input.ref } : {}),
  };
}

/** WhatsApp Cloud API (Meta). Documentación: developers.facebook.com/docs/whatsapp/cloud-api */
export class MetaCloudProvider implements MessagingProvider {
  readonly name = "meta" as const;
  constructor(private readonly cfg: { token: string; phoneNumberId: string; apiVersion: string }) {}

  private async post(body: object): Promise<SendResult> {
    if (!this.cfg.token || !this.cfg.phoneNumberId) {
      return { ok: false, error: "Faltan las credenciales de WhatsApp.", code: "CONFIG", retryable: false, uncertain: false };
    }
    const uncertain: SendResult = { ok: false, error: UNCERTAIN_MESSAGE, code: UNCERTAIN_CODE, retryable: false, uncertain: true };
    let res: Response;
    try {
      res = await fetch(`https://graph.facebook.com/${this.cfg.apiVersion}/${this.cfg.phoneNumberId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.cfg.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
        cache: "no-store",
      });
    } catch (err) {
      // Si ni siquiera hubo conexión, no se envió nada. Cualquier otro corte es ambiguo.
      const code = ((err as Error).cause as { code?: string } | undefined)?.code ?? "";
      if (["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT"].includes(code)) {
        return { ok: false, error: "No hubo conexión con WhatsApp. Se reintentará solo.", code: "RED", retryable: true, uncertain: false };
      }
      return uncertain;
    }
    const json = (await res.json().catch(() => null)) as { messages?: { id?: string }[]; error?: { code?: number } } | null;
    if (res.ok) {
      const waId = json?.messages?.[0]?.id;
      return waId ? { ok: true, waId } : uncertain;
    }
    // 5xx sin un error de Meta reconocible (p. ej. un proxy): tampoco se sabe si se procesó.
    if (res.status >= 500 && json?.error?.code === undefined) return uncertain;
    const info = describeMetaError(json?.error?.code, res.status);
    return { ok: false, error: info.message, code: String(json?.error?.code ?? res.status), retryable: info.retryable, uncertain: false };
  }

  sendTemplate(input: SendTemplateInput) {
    return this.post(templatePayload(input));
  }

  sendText(input: { to: string; body: string }) {
    return this.post({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phoneDigits(input.to),
      type: "text",
      text: { body: input.body, preview_url: true },
    });
  }
}
