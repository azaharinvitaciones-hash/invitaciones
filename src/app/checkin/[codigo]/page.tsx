import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { asSystem } from "@/lib/db";
import { checkinWedding } from "@/lib/checkin/session";
import { PinForm } from "./pin-form";
import { Scanner } from "./scanner";

export const instant = false;
export const metadata: Metadata = { title: "Check-in", robots: { index: false, follow: false } };

/** Check-in para el personal del salón: PIN → escáner de pases. */
export default async function CheckinPage({ params }: PageProps<"/checkin/[codigo]">) {
  await connection();
  const { codigo } = await params;
  if (!/^[a-z0-9]{6,12}$/.test(codigo)) notFound();
  const [w] = await asSystem((tx) =>
    tx.query<{ id: string; title: string }>(
      `select id, coalesce(display_title, partner_1_name) as title from public.weddings
       where checkin_code = $1 and public.feature_enabled(features -> 'qr_checkin')`,
      [codigo],
    ),
  );
  if (!w) notFound();
  const session = await checkinWedding(codigo);
  return (
    <main className="flex min-h-svh flex-col justify-center bg-black px-5 py-8 text-white">
      {session === w.id ? <Scanner code={codigo} title={w.title} /> : <PinForm code={codigo} />}
    </main>
  );
}
