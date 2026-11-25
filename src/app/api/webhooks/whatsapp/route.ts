import { parseWebhook, verifySignature } from "@/lib/whatsapp/webhook";
import { recordInboundEvents, recordStatusEvents } from "@/lib/whatsapp/dispatch";

/** Verificación de la suscripción (Meta → Configuración del webhook). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

/** Estados de mensajes y mensajes entrantes. Se rechaza todo lo que no traiga la firma de Meta. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET ?? "")) {
    return new Response("Invalid signature", { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const { statuses, inbound } = parseWebhook(payload);
  try {
    await recordStatusEvents(statuses);
    await recordInboundEvents(inbound);
  } catch (err) {
    console.error("[webhook:whatsapp]", err);
    return new Response("Error", { status: 500 }); // Meta reintenta
  }
  return new Response("ok", { status: 200 });
}
