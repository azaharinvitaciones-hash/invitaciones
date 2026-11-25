"use server";

import { asSystem, dbErrorCode } from "@/lib/db";
import { checkinWedding, ipHash, startCheckinSession } from "@/lib/checkin/session";

export type Pass = {
  group_id: string;
  display_name: string;
  seats: number;
  status: "pendiente" | "confirmado" | "rechazado";
  attending: number;
  table: string | null;
  arrived: number;
  people?: string[];
};

export async function verifyPinAction(code: string, pin: string): Promise<{ ok: boolean; error?: "PIN" | "RATE_LIMITED" }> {
  try {
    const ip = await ipHash();
    const [row] = await asSystem((tx) =>
      tx.query<{ w: string | null }>(`select public.checkin_verify_pin($1, $2, $3) as w`, [String(code).slice(0, 20), String(pin).slice(0, 12), ip]),
    );
    if (!row?.w) return { ok: false, error: "PIN" };
    await startCheckinSession(code, row.w);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: dbErrorCode(err) === "RATE_LIMITED" ? "RATE_LIMITED" : "PIN" };
  }
}

async function wedding(code: string) {
  const id = await checkinWedding(code);
  if (!id) throw new Error("SESSION");
  return id;
}

export async function lookupPassAction(code: string, scanned: string): Promise<Pass | null> {
  const w = await wedding(code);
  const [row] = await asSystem((tx) => tx.query<{ r: Pass | null }>(`select public.checkin_lookup($1, $2) as r`, [w, scanned.trim().slice(0, 100)]));
  return row?.r ?? null;
}

export async function searchAction(code: string, q: string): Promise<Pass[]> {
  const w = await wedding(code);
  const rows = await asSystem((tx) => tx.query<{ r: Pass }>(`select r from public.checkin_search($1, $2) r`, [w, q.slice(0, 60)]));
  return rows.map((x) => x.r);
}

export async function registerAction(code: string, groupId: string, people: number): Promise<{ ok: boolean; error?: string; totals?: { arrived_people: number; arrived_groups: number } }> {
  const w = await wedding(code);
  try {
    const [row] = await asSystem((tx) =>
      tx.query<{ r: { arrived_people: number; arrived_groups: number } }>(`select public.checkin_register($1, $2, $3, 'salon') as r`, [w, groupId, people]),
    );
    return { ok: true, totals: row!.r };
  } catch (err) {
    return { ok: false, error: dbErrorCode(err) };
  }
}

export async function statsAction(code: string): Promise<{ arrived: number; confirmed: number }> {
  const w = await wedding(code);
  const [s] = await asSystem((tx) =>
    tx.query<{ arrived: number; confirmed: number }>(
      `select coalesce((select sum(people_count) from public.checkins where wedding_id = $1), 0)::int as arrived,
              coalesce((select sum(attending_count) from public.rsvps where wedding_id = $1), 0)::int as confirmed`,
      [w],
    ),
  );
  return s!;
}
