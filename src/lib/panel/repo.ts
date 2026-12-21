import type { Tx } from "@/lib/db";
import type { WeddingStatus } from "@/lib/weddings/schemas";

/**
 * Lecturas del panel de la pareja. Corren como el usuario (withUser): la RLS limita todo a SU boda.
 */
export type PanelWedding = {
  id: string;
  slug: string;
  title: string;
  status: WeddingStatus;
  event_at: Date;
  timezone: string;
  rsvp_deadline: Date | null;
  created_at: Date;
  features: Record<string, unknown>;
  client_can_edit_guests: boolean;
  country_code: string;
  plan_name: string | null;
};

export async function getPanelWedding(tx: Tx, slug: string): Promise<PanelWedding | null> {
  const [w] = await tx.query<PanelWedding>(
    `select w.id, w.slug, coalesce(w.display_title, w.partner_1_name || coalesce(' & ' || w.partner_2_name, '')) as title,
            w.status, w.event_at, w.timezone, w.rsvp_deadline, w.created_at, w.features, w.client_can_edit_guests,
            w.country_code, p.name as plan_name
     from public.weddings w left join public.plans p on p.id = w.plan_id
     where w.slug = $1`,
    [slug],
  );
  return w ?? null;
}

export type PanelStats = {
  groups: number;
  seats: number;
  sent: number;
  opened: number;
  confirmed_groups: number;
  declined_groups: number;
  pending_groups: number;
  people_confirmed: number;
  messages: number;
};

export async function getPanelStats(tx: Tx, weddingId: string): Promise<PanelStats> {
  const [s] = await tx.query<PanelStats>(
    `select coalesce(s.groups, 0) as groups, coalesce(s.seats, 0) as seats, coalesce(s.sent, 0) as sent,
            coalesce(s.opened, 0) as opened, coalesce(s.confirmed_groups, 0) as confirmed_groups,
            coalesce(s.declined_groups, 0) as declined_groups, coalesce(s.pending_groups, 0) as pending_groups,
            coalesce(s.people_confirmed, 0) as people_confirmed,
            (select count(*)::int from public.rsvps r where r.wedding_id = $1 and r.message_to_couple is not null and not r.message_hidden) as messages
     from (select $1::uuid as id) x
     left join public.wedding_guest_stats s on s.wedding_id = x.id`,
    [weddingId],
  );
  return s!;
}

export type PanelGroup = {
  id: string;
  display_name: string;
  phone_e164: string | null;
  seats_allocated: number;
  tags: string[];
  table_name: string | null;
  status: "pendiente" | "confirmado" | "rechazado";
  attending_count: number;
  responded_at: Date | null;
  invitation_sent_at: Date | null;
  first_opened_at: Date | null;
  attendees: string[];
  has_message: boolean;
};

export function listPanelGroups(tx: Tx, weddingId: string) {
  return tx.query<PanelGroup>(
    `select g.id, g.display_name, g.phone_e164, g.seats_allocated, g.tags, t.name as table_name,
            r.status, r.attending_count, r.responded_at, g.invitation_sent_at, g.first_opened_at,
            (r.message_to_couple is not null) as has_message,
            coalesce((select array_agg(x.full_name order by x.sort) from public.guests x
                      where x.group_id = g.id and x.attending and x.full_name is not null), '{}') as attendees
     from public.guest_groups g
     join public.rsvps r on r.group_id = g.id
     left join public.seating_tables t on t.id = g.table_id
     where g.wedding_id = $1
     order by g.seq`,
    [weddingId],
  );
}

export type GroupDetail = {
  group: PanelGroup & { email: string | null; language: string | null; message_to_couple: string | null };
  guests: { id: string; full_name: string | null; attending: boolean | null; menu_choice: string | null; allergies: string | null; is_child: boolean }[];
  messages: { id: string; status: string; channel: string; body: string | null; created_at: Date; sent_at: Date | null; read_at: Date | null; reminder: boolean }[];
  history: { id: number; created_at: Date; actor_type: string; snapshot: { attending: boolean; attending_count: number } }[];
};

export async function getGroupDetail(tx: Tx, weddingId: string, groupId: string): Promise<GroupDetail | null> {
  const [group] = await tx.query<GroupDetail["group"]>(
    `select g.id, g.display_name, g.phone_e164, g.email, g.language, g.seats_allocated, g.tags, t.name as table_name,
            r.status, r.attending_count, r.responded_at, r.message_to_couple, g.invitation_sent_at, g.first_opened_at,
            (r.message_to_couple is not null) as has_message, '{}'::text[] as attendees
     from public.guest_groups g join public.rsvps r on r.group_id = g.id
     left join public.seating_tables t on t.id = g.table_id
     where g.wedding_id = $1 and g.id = $2`,
    [weddingId, groupId],
  );
  if (!group) return null;
  const [guests, messages, history] = await Promise.all([
    tx.query<GroupDetail["guests"][number]>(
      `select id, full_name, attending, menu_choice, allergies, is_child from public.guests where group_id = $1 order by sort, created_at`,
      [groupId],
    ),
    tx.query<GroupDetail["messages"][number]>(
      `select id, status, channel, body, created_at, sent_at, read_at, (reminder_job_id is not null) as reminder
       from public.messages where group_id = $1 and direction = 'saliente' and not simulated order by created_at desc`,
      [groupId],
    ),
    tx.query<GroupDetail["history"][number]>(
      `select id, created_at, actor_type, snapshot from public.rsvp_history where group_id = $1 order by created_at desc limit 20`,
      [groupId],
    ),
  ]);
  return { group, guests, messages, history };
}

export type WallMessage = { group_id: string; display_name: string; message: string; responded_at: Date; hidden: boolean; status: string };

export function listWall(tx: Tx, weddingId: string) {
  return tx.query<WallMessage>(
    `select g.id as group_id, g.display_name, r.message_to_couple as message, r.responded_at, r.message_hidden as hidden, r.status
     from public.rsvps r join public.guest_groups g on g.id = r.group_id
     where r.wedding_id = $1 and r.message_to_couple is not null
     order by r.responded_at desc`,
    [weddingId],
  );
}

// ---------------------------------------------------------------------------
// Solicitudes de cambio
// ---------------------------------------------------------------------------
export type ChangeRequestRow = {
  id: string;
  wedding_id: string;
  wedding_title: string;
  group_id: string | null;
  group_name: string | null;
  type: "diseno" | "agregar_invitados" | "quitar_invitados" | "corregir_datos" | "otro";
  status: "abierta" | "en_progreso" | "resuelta" | "rechazada";
  title: string;
  body: string | null;
  requested_by_name: string | null;
  assigned_to: string | null;
  assigned_name: string | null;
  counts_as_design_round: boolean;
  resolution_note: string | null;
  created_at: Date;
  resolved_at: Date | null;
};

export function listChangeRequests(tx: Tx, weddingId?: string, onlyOpen = false) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (weddingId) {
    params.push(weddingId);
    where.push(`c.wedding_id = $${params.length}`);
  }
  if (onlyOpen) where.push(`c.status in ('abierta', 'en_progreso')`);
  return tx.query<ChangeRequestRow>(
    `select c.id, c.wedding_id, coalesce(w.display_title, w.partner_1_name) as wedding_title, c.group_id, g.display_name as group_name,
            c.type, c.status, c.title, c.body, rp.full_name as requested_by_name, c.assigned_to, ap.full_name as assigned_name,
            c.counts_as_design_round, c.resolution_note, c.created_at, c.resolved_at
     from public.change_requests c
     join public.weddings w on w.id = c.wedding_id
     left join public.guest_groups g on g.id = c.group_id
     left join public.profiles rp on rp.id = c.requested_by
     left join public.profiles ap on ap.id = c.assigned_to
     ${where.length ? `where ${where.join(" and ")}` : ""}
     order by (c.status in ('abierta', 'en_progreso')) desc, c.created_at desc
     limit 300`,
    params,
  );
}

export async function createChangeRequest(
  tx: Tx,
  weddingId: string,
  input: { type: ChangeRequestRow["type"]; title: string; body?: string; groupId?: string | null },
): Promise<string> {
  const [row] = await tx.query<{ id: string }>(
    `insert into public.change_requests (wedding_id, group_id, type, title, body, requested_by)
     values ($1, $2, $3::public.change_req_type, $4, $5, auth.uid()) returning id`,
    [weddingId, input.groupId ?? null, input.type, input.title, input.body || null],
  );
  return row!.id;
}

export async function updateChangeRequest(
  tx: Tx,
  id: string,
  input: { status: ChangeRequestRow["status"]; countsAsDesignRound: boolean; resolutionNote?: string; assignToMe?: boolean },
): Promise<void> {
  const rows = await tx.query(
    `update public.change_requests set
       status = $2::public.change_req_status,
       counts_as_design_round = $3,
       resolution_note = nullif($4, ''),
       assigned_to = case when $5 then auth.uid() else assigned_to end,
       resolved_at = case when $2 in ('resuelta', 'rechazada') then coalesce(resolved_at, now()) else null end
     where id = $1 returning id`,
    [id, input.status, input.countsAsDesignRound, input.resolutionNote ?? "", input.assignToMe ?? false],
  );
  if (!rows.length) throw new Error("FORBIDDEN");
}

export async function designRounds(tx: Tx, weddingId: string): Promise<{ used: number; included: number }> {
  const [r] = await tx.query<{ used: number; included: number }>(`select * from public.design_rounds_usage($1)`, [weddingId]);
  return r ?? { used: 0, included: 0 };
}
