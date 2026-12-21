import { toast } from "sonner";
import { getMessages } from "@/i18n";
import type { QueueResult } from "@/lib/whatsapp/queue";

const t = getMessages().admin.whatsapp.sends;

/** Resultado de encolar: cuántos entraron y por qué se omitió al resto. */
export function toastResult(r: QueueResult) {
  if (r.duplicate) return void toast.info(t.duplicate);
  const reasons = (Object.keys(r.skipped) as (keyof QueueResult["skipped"])[]).filter((k) => r.skipped[k] > 0);
  const total = reasons.reduce((s, k) => s + r.skipped[k], 0);
  const description = reasons.map((k) => t.reasons[k](r.skipped[k])).join(" · ") || undefined;
  if (r.queued) toast.success(t.queued(r.queued, total), { description });
  else toast.warning(t.nothing, { description });
}
