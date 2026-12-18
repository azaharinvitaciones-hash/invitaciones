import Link from "next/link";
import type { Tx } from "@/lib/db";
import { EmptyState } from "./page-header";

type AuditRow = {
  id: number;
  wedding_id: string | null;
  wedding_title: string | null;
  actor_type: string;
  actor_name: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: Date;
};

const ENTITY: Record<string, string> = {
  guest_groups: "Invitación",
  guests: "Persona",
  rsvps: "Respuesta",
  weddings: "Boda",
  wedding_members: "Usuarios de la pareja",
  wedding_payments: "Pago",
  wedding_addons: "Complemento",
  wedding_secrets: "PIN de check-in",
  seating_tables: "Mesa",
  change_requests: "Solicitud",
  reminder_rules: "Regla de recordatorio",
  send_batches: "Envío masivo",
  messages: "Mensaje",
  design_approvals: "Aprobación de diseño",
  profiles: "Perfil",
};
const ACTION: Record<string, string> = { insert: "creó", update: "cambió", delete: "eliminó" };
const ACTOR: Record<string, string> = { guest: "Invitado", system: "Sistema", webhook: "WhatsApp" };
const HIDDEN = new Set(["updated_at", "created_at", "features", "content", "seq"]);

export async function loadAudit(tx: Tx, opts: { weddingId?: string; entity?: string; limit?: number }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.weddingId) {
    params.push(opts.weddingId);
    where.push(`a.wedding_id = $${params.length}`);
  }
  if (opts.entity) {
    params.push(opts.entity);
    where.push(`a.entity = $${params.length}`);
  }
  params.push(opts.limit ?? 200);
  return tx.query<AuditRow>(
    `select a.id, a.wedding_id, coalesce(w.display_title, w.partner_1_name) as wedding_title, a.actor_type,
            p.full_name as actor_name, a.action, a.entity, a.entity_id, a.before, a.after, a.created_at
     from public.audit_log a
     left join public.profiles p on p.id = a.actor_id
     left join public.weddings w on w.id = a.wedding_id
     ${where.length ? `where ${where.join(" and ")}` : ""}
     order by a.id desc limit $${params.length}`,
    params,
  );
}

const short = (v: unknown) => {
  const s = v === null || v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
};

/** Quién cambió qué y cuándo. */
export function AuditList({ rows, timezone = "America/Bogota", showWedding }: { rows: AuditRow[]; timezone?: string; showWedding?: boolean }) {
  const fmt = new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "medium", hour12: true, timeZone: timezone });
  if (!rows.length) return <EmptyState title="Sin registros">Cada cambio en invitados, respuestas, envíos y permisos queda anotado aquí.</EmptyState>;
  return (
    <ul className="divide-y rounded-xl border bg-card text-sm">
      {rows.map((r) => {
        const keys = Object.keys(r.action === "delete" ? (r.before ?? {}) : (r.after ?? {})).filter((k) => !HIDDEN.has(k));
        const row = r.after ?? r.before;
        return (
          <li key={r.id} className="space-y-1 px-4 py-3">
            <p>
              <span className="font-medium">{r.actor_name ?? ACTOR[r.actor_type] ?? r.actor_type}</span> {ACTION[r.action] ?? r.action}{" "}
              <span className="font-medium">{ENTITY[r.entity] ?? r.entity}</span>
              {showWedding && r.wedding_id && (
                <>
                  {" · "}
                  <Link href={`/admin/bodas/${r.wedding_id}/auditoria`} className="underline underline-offset-2">
                    {r.wedding_title}
                  </Link>
                </>
              )}
              <time className="ml-2 text-xs text-muted-foreground tabular-nums">{fmt.format(new Date(r.created_at))}</time>
            </p>
            {r.action === "update" && keys.length > 0 && (
              <ul className="space-y-0.5 text-xs text-muted-foreground">
                {keys.slice(0, 6).map((k) => (
                  <li key={k}>
                    <code>{k}</code>: {short(r.before?.[k])} → <span className="text-foreground">{short(r.after?.[k])}</span>
                  </li>
                ))}
              </ul>
            )}
            {r.action !== "update" && (
              <p className="text-xs text-muted-foreground">{short(row?.display_name ?? row?.title ?? row?.full_name ?? r.entity_id)}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export const AUDIT_ENTITIES = Object.entries(ENTITY);
