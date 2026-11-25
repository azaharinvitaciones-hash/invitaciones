import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { usingLocalDb } from "@/lib/invitation/backend";

export const instant = false;

/**
 * SOLO DESARROLLO (base local PGlite): enlaces a las invitaciones del seed.
 * En producción o con Supabase configurado devuelve 404.
 */
export default function DevPage() {
  if (!usingLocalDb) notFound();
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <h1 className="font-heading text-4xl">Invitaciones de prueba</h1>
      <p className="mt-2 text-muted-foreground">
        Base local (PGlite) en <code>.data/pglite</code>. Las respuestas se guardan; para empezar de cero:{" "}
        <code>npm run dev:reset</code>.
      </p>
      <Suspense fallback={<p className="mt-8">Cargando…</p>}>
        <Groups />
      </Suspense>
    </main>
  );
}

type Row = { wedding: string; template: string; plan: string; display_name: string; seats: number; status: string; attending: number; token: string };

async function Groups() {
  await connection();
  const { localDb } = await import("@/lib/invitation/local-db");
  const db = await localDb();
  const { rows } = await db.query<Row>(`
    select w.display_title as wedding, t.code as template, p.name as plan, g.display_name,
           g.seats_allocated as seats, r.status::text as status, r.attending_count as attending, g.token
    from public.guest_groups g
    join public.weddings w on w.id = g.wedding_id
    join public.rsvps r on r.group_id = g.id
    left join public.templates t on t.id = w.template_id
    left join public.plans p on p.id = w.plan_id
    order by w.event_at, g.created_at`);

  const byWedding = Map.groupBy(rows, (r) => `${r.wedding} · ${r.template} · ${r.plan}`);
  return (
    <div className="mt-8 space-y-10">
      {[...byWedding.entries()].map(([title, groups]) => (
        <section key={title}>
          <h2 className="text-lg font-medium">{title}</h2>
          <ul className="mt-3 divide-y rounded-xl border bg-card">
            {groups.map((g) => (
              <li key={g.token} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <Link href={`/i/${g.token}`} className="underline underline-offset-4">
                  {g.display_name}
                </Link>
                <span className="text-muted-foreground">
                  {g.status}
                  {g.status === "confirmado" ? ` (${g.attending}/${g.seats})` : ` · ${g.seats} cupos`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
