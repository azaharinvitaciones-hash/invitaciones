import { whatsappConfig } from "@/lib/whatsapp/config";
import { parseWebhook, verifyChallenge, verifySignature, webhookShape } from "@/lib/whatsapp/webhook";
import { recordInboundEvents, recordStatusEvents } from "@/lib/whatsapp/dispatch";

export const maxDuration = 60;

/** Verificación de la suscripción (Meta → Configuración del webhook). */
export async function GET(req: Request) {
  const challenge = verifyChallenge(new URL(req.url).searchParams, whatsappConfig().verifyToken);
  if (challenge === null) return new Response("Forbidden", { status: 403 });
  return new Response(challenge, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
}

/** Estados de mensajes y mensajes entrantes. Se rechaza todo lo que no traiga la firma de Meta. */
export async function POST(req: Request) {
  const cfg = whatsappConfig();
  // Bytes tal como llegaron: la firma se calcula antes de interpretar nada.
  const raw = new Uint8Array(await req.arrayBuffer());
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), cfg.appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const { statuses, inbound, ignored } = parseWebhook(payload, cfg);
  // Sin teléfonos ni textos: solo cuántos eventos y, si se descartan, de qué cuenta y número venían.
  console.info(`[webhook:whatsapp] estados=${statuses.length} mensajes=${inbound.length} descartados=${ignored.length}`);
  if (!statuses.length && !inbound.length && !ignored.length) console.info(`[webhook:whatsapp] forma: ${webhookShape(payload)}`);
  for (const i of ignored) {
    console.warn(
      `[webhook:whatsapp] descartado: cuenta ${i.account} (esperada ${cfg.businessAccountId || "—"}), número ${i.number} (esperado ${cfg.phoneNumberId || "—"})`,
    );
  }
  try {
    await recordStatusEvents(statuses);
    await recordInboundEvents(inbound);
  } catch (err) {
    console.error("[webhook:whatsapp]", (err as Error).message);
    return new Response("Error", { status: 500 }); // Meta reintenta; todo es idempotente
  }
  return new Response("ok", { status: 200 });
}
