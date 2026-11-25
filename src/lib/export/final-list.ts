import type { Tx } from "@/lib/db";

/**
 * Lista final para el salón y el catering. Una fila por persona que asiste.
 * Los totales salen de los mismos datos que el panel (rsvps.attending_count), por eso cuadran.
 */
export type FinalPerson = {
  group_name: string;
  full_name: string;
  is_child: boolean;
  menu: string | null;
  allergies: string | null;
  table: string | null;
  phone: string | null;
  tags: string[];
};

export type FinalGroup = {
  group_name: string;
  attending: number;
  seats: number;
  table: string | null;
  phone: string | null;
  message: string | null;
};

export type FinalList = {
  wedding: { title: string; event_at: Date; timezone: string; level: "basica" | "completa" };
  totals: { people: number; groups: number; children: number; withAllergies: number; pendingGroups: number; declinedGroups: number };
  people: FinalPerson[];
  groups: FinalGroup[];
  menus: { menu: string; count: number }[];
  tables: { table: string; people: number; groups: string[] }[];
  allergies: { full_name: string; group_name: string; allergies: string; table: string | null }[];
};

export async function buildFinalList(tx: Tx, weddingId: string): Promise<FinalList | null> {
  const [w] = await tx.query<{ title: string; event_at: Date; timezone: string; level: string | null }>(
    `select coalesce(display_title, partner_1_name || coalesce(' & ' || partner_2_name, '')) as title, event_at, timezone,
            features->>'export_level' as level
     from public.weddings where id = $1`,
    [weddingId],
  );
  if (!w) return null;

  const groups = await tx.query<FinalGroup & { group_id: string }>(
    `select g.id as group_id, g.display_name as group_name, r.attending_count as attending, g.seats_allocated as seats,
            t.name as "table", g.phone_e164 as phone, case when r.message_hidden then null else r.message_to_couple end as message
     from public.guest_groups g join public.rsvps r on r.group_id = g.id
     left join public.seating_tables t on t.id = g.table_id
     where g.wedding_id = $1 and r.status = 'confirmado'
     order by t.sort nulls last, t.name nulls last, g.seq`,
    [weddingId],
  );

  // Personas con nombre que asisten; si un grupo confirmó más personas de las que tiene con nombre
  // (no debería pasar con el RSVP actual), se completan como "Acompañante" para que el total cuadre.
  const named = await tx.query<FinalPerson & { group_id: string }>(
    `select g.id as group_id, g.display_name as group_name, x.full_name, x.is_child, x.menu_choice as menu, x.allergies,
            t.name as "table", g.phone_e164 as phone, g.tags
     from public.guests x
     join public.guest_groups g on g.id = x.group_id
     join public.rsvps r on r.group_id = g.id
     left join public.seating_tables t on t.id = g.table_id
     where g.wedding_id = $1 and r.status = 'confirmado' and x.attending
     order by t.sort nulls last, t.name nulls last, g.seq, x.sort`,
    [weddingId],
  );
  const people: FinalPerson[] = [];
  for (const g of groups) {
    const mine = named.filter((p) => p.group_id === g.group_id).slice(0, g.attending);
    people.push(
      ...mine.map((p) => ({
        group_name: p.group_name,
        full_name: p.full_name,
        is_child: p.is_child,
        menu: p.menu,
        allergies: p.allergies,
        table: p.table,
        phone: p.phone,
        tags: p.tags,
      })),
    );
    for (let i = mine.length; i < g.attending; i++) {
      people.push({ group_name: g.group_name, full_name: `Acompañante ${i + 1}`, is_child: false, menu: null, allergies: null, table: g.table, phone: g.phone, tags: [] });
    }
  }

  const [counts] = await tx.query<{ pending: number; declined: number }>(
    `select count(*) filter (where status = 'pendiente')::int as pending, count(*) filter (where status = 'rechazado')::int as declined
     from public.rsvps where wedding_id = $1`,
    [weddingId],
  );

  const menuMap = new Map<string, number>();
  for (const p of people) menuMap.set(p.menu ?? "Sin elegir", (menuMap.get(p.menu ?? "Sin elegir") ?? 0) + 1);
  const tableMap = new Map<string, { people: number; groups: string[] }>();
  for (const g of groups) {
    const key = g.table ?? "Sin mesa";
    const cur = tableMap.get(key) ?? { people: 0, groups: [] };
    cur.people += g.attending;
    cur.groups.push(g.group_name);
    tableMap.set(key, cur);
  }

  return {
    wedding: { title: w.title, event_at: w.event_at, timezone: w.timezone, level: w.level === "completa" ? "completa" : "basica" },
    totals: {
      people: people.length,
      groups: groups.length,
      children: people.filter((p) => p.is_child || p.menu === "Infantil").length,
      withAllergies: people.filter((p) => p.allergies).length,
      pendingGroups: counts?.pending ?? 0,
      declinedGroups: counts?.declined ?? 0,
    },
    people,
    groups: groups.map((g) => ({ group_name: g.group_name, attending: g.attending, seats: g.seats, table: g.table, phone: g.phone, message: g.message })),
    menus: [...menuMap.entries()].map(([menu, count]) => ({ menu, count })).sort((a, b) => b.count - a.count),
    tables: [...tableMap.entries()].map(([table, v]) => ({ table, ...v })),
    allergies: people.filter((p) => p.allergies).map((p) => ({ full_name: p.full_name, group_name: p.group_name, allergies: p.allergies!, table: p.table })),
  };
}
