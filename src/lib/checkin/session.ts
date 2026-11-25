import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

/**
 * Sesión del personal del salón (sin cuenta): cookie firmada ligada a UNA boda, 18 h.
 * Formato: <weddingId>.<expiraEpoch>.<hmac>
 */
const TTL_SECONDS = 18 * 60 * 60;
const cookieName = (code: string) => `ck_${code}`;

function secret(): string {
  const s = process.env.CHECKIN_SECRET ?? process.env.CRON_SECRET;
  if (!s && process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_DB) throw new Error("Falta CHECKIN_SECRET");
  return s ?? "dev-checkin-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export async function startCheckinSession(code: string, weddingId: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const payload = `${weddingId}.${exp}`;
  (await cookies()).set(cookieName(code), `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: `/checkin/${code}`,
    maxAge: TTL_SECONDS,
  });
}

/** Devuelve el id de la boda si la cookie es válida y no venció. */
export async function checkinWedding(code: string): Promise<string | null> {
  const raw = (await cookies()).get(cookieName(code))?.value;
  if (!raw) return null;
  const [weddingId, exp, mac] = raw.split(".");
  if (!weddingId || !exp || !mac) return null;
  const expected = Buffer.from(sign(`${weddingId}.${exp}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return weddingId;
}

export async function ipHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  return ip ? createHash("sha256").update(`${process.env.IP_HASH_SALT ?? "dev-salt"}:${ip}`).digest("hex").slice(0, 32) : null;
}
