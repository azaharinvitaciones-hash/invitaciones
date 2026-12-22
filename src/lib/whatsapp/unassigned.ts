import type { Tx } from "@/lib/db";

/**
 * Mensajes de WhatsApp que no se pudieron asociar a un invitado. Corren como el usuario (withUser):
 * verlos exige ser del equipo, y asignarlos, gestionar la boda del invitado elegido (lo valida el SQL).
 */
export type UnassignedRow = {
  id: string;
  phone_e164: string | null;
  profile_name: string | null;
  body: string | null;
  received_at: Date;
  /** Ya sabemos de quién es el BSUID (por ejemplo, porque se asignó otro mensaje suyo). */
  known: boolean;
};

export function listUnassigned(tx: Tx) {
  return tx.query<UnassignedRow>(
    `select id, phone_e164, profile_name, body, received_at, false as known
     from public.wa_unassigned where resolved_at is null order by received_at desc limit 200`,
  );
}

export function countUnassigned(tx: Tx) {
  return tx.query<{ n: number }>(`select count(*)::int as n from public.wa_unassigned where resolved_at is null`).then((r) => r[0]?.n ?? 0);
}

export type GroupMatch = { id: string; display_name: string; phone_e164: string | null; wedding_id: string; wedding: string };

/** Invitados de las bodas que gestiona el usuario (RLS), por nombre o teléfono. */
export function searchGroups(tx: Tx, query: string) {
  const text = query.trim();
  const digits = text.replace(/\D/g, "");
  return tx.query<GroupMatch>(
    `select g.id, g.display_name, g.phone_e164, w.id as wedding_id,
            coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as wedding
     from public.guest_groups g join public.weddings w on w.id = g.wedding_id
     where public.is_staff_of(w.id)
       and (g.display_name ilike '%' || $1 || '%' or ($2 <> '' and length($2) >= 4 and g.phone_e164 like '%' || $2 || '%'))
     order by w.event_at desc, g.display_name
     limit 10`,
    [text, digits],
  );
}

export async function assignUnassigned(tx: Tx, id: string, groupId: string): Promise<string> {
  const [r] = await tx.query<{ wedding: string }>(`select public.wa_assign_unassigned($1, $2) as wedding`, [id, groupId]);
  return r!.wedding;
}

export async function discardUnassigned(tx: Tx, id: string): Promise<void> {
  await tx.query(`select public.wa_discard_unassigned($1)`, [id]);
}
