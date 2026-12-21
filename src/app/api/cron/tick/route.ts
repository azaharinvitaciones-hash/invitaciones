import { usingLocalDb } from "@/lib/invitation/backend";
import { tick } from "@/lib/whatsapp/dispatch";

export const maxDuration = 60;

/**
 * Programador: envía la cola y los recordatorios. Lo llama pg_cron (vía pg_net) o Vercel Cron
 * cada 5 minutos con `Authorization: Bearer <CRON_SECRET>`. Es seguro llamarlo de más:
 * toda la unicidad y las ventanas horarias se resuelven en la base.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret ? auth !== `Bearer ${secret}` : !usingLocalDb) return new Response("Unauthorized", { status: 401 });
  const result = await tick();
  return Response.json(result);
}

export const POST = GET;
