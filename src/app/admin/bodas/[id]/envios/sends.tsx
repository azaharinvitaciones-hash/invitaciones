"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import type { SendRow, TemplateRow } from "@/lib/whatsapp/queue";
import { manualLinksAction, markSentAction, queueInvitationsAction } from "@/app/admin/actions";
import { CustomMessage, type CustomMessageContext } from "./custom-message";

const t = getMessages().admin.whatsapp.sends;
type Filter = "unsent" | "pending" | "failed" | "all";
type Link = { id: string; display_name: string; phone_e164: string | null; text: string; url: string | null };

const tone: Record<string, string> = {
  en_cola: "bg-muted",
  enviado: "bg-accent",
  entregado: "bg-success/15",
  leido: "bg-success/30",
  fallido: "bg-destructive/15",
};

export type SendView = SendRow & { last_at_label: string | null };

export function Sends({
  weddingId,
  rows,
  templates,
  custom,
}: {
  weddingId: string;
  rows: SendView[];
  templates: TemplateRow[];
  custom: CustomMessageContext;
}) {
  const [filter, setFilter] = useState<Filter>(rows.some((r) => !r.invitation_sent_at) ? "unsent" : "pending");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [templateId, setTemplateId] = useState(templates.find((x) => x.purpose === "invitacion")?.id ?? templates[0]?.id ?? "");
  const [schedule, setSchedule] = useState("");
  const [links, setLinks] = useState<Link[] | null>(null);
  const [pending, start] = useTransition();

  const visible = useMemo(
    () =>
      rows.filter((r) =>
        filter === "unsent" ? !r.invitation_sent_at : filter === "pending" ? r.rsvp === "pendiente" : filter === "failed" ? r.last_status === "fallido" : true,
      ),
    [rows, filter],
  );
  const ids = [...selected].filter((id) => visible.some((r) => r.group_id === id));
  const sendable = rows.filter((r) => r.phone_e164 && !r.opted_out);

  return (
    <div className="space-y-4">
      <CustomMessage
        weddingId={weddingId}
        context={custom}
        sendableCount={sendable.length}
        selectedIds={ids}
        sample={sendable[0] ?? null}
        onLinks={setLinks}
        onSent={() => setSelected(new Set())}
      />

      <div className="flex flex-wrap gap-2" role="tablist">
        {(Object.keys(t.filter) as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => {
              setFilter(f);
              setSelected(new Set());
            }}
            className={cn("rounded-full border px-3 py-1 text-sm", filter === f && "border-primary bg-primary text-primary-foreground")}
          >
            {t.filter[f]} ({rows.filter((r) => (f === "unsent" ? !r.invitation_sent_at : f === "pending" ? r.rsvp === "pendiente" : f === "failed" ? r.last_status === "fallido" : true)).length})
          </button>
        ))}
      </div>

      <div className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
        <label className="space-y-1 text-sm">
          <span>{t.template}</span>
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
            {templates.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.language}) — {x.body_preview.slice(0, 60)}…
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>{t.schedule}</span>
          <Input type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} title={t.scheduleHint} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!ids.length || pending || !templateId}
            onClick={() =>
              start(async () => {
                const r = await queueInvitationsAction(weddingId, ids, templateId, schedule || null);
                if (!r.ok) return void toast.error(r.error);
                toast.success(t.queued(r.data.queued, r.data.skipped));
                setSelected(new Set());
              })
            }
          >
            {pending ? t.sending : t.send(ids.length)}
          </Button>
          <Button
            variant="outline"
            disabled={!ids.length || pending}
            onClick={() =>
              start(async () => {
                const r = await manualLinksAction(weddingId, ids, templateId);
                if (r.ok) setLinks(r.data);
                else toast.error(r.error);
              })
            }
          >
            {t.manual}
          </Button>
        </div>
      </div>

      {links && (
        <section className="space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">{t.manualHint}</p>
          <ul className="divide-y">
            {links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="font-medium">{l.display_name}</span>
                <span className="flex gap-2">
                  {l.url ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={l.url} target="_blank" rel="noopener noreferrer">
                        {t.openWa}
                      </a>
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">{t.noPhone}</span>
                  )}
                  <Button
                    size="sm"
                    onClick={() =>
                      start(async () => {
                        const r = await markSentAction(weddingId, l.id, l.text);
                        if (r.ok) {
                          toast.success(t.marked);
                          setLinks((ls) => ls?.filter((x) => x.id !== l.id) ?? null);
                        } else toast.error(r.error);
                      })
                    }
                  >
                    {t.markSent}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label={t.selectAll}
                  checked={visible.length > 0 && ids.length === visible.filter((r) => r.phone_e164 && !r.opted_out).length}
                  onChange={(e) => setSelected(e.target.checked ? new Set(visible.filter((r) => r.phone_e164 && !r.opted_out).map((r) => r.group_id)) : new Set())}
                />
              </th>
              <th className="px-3 py-3 font-medium">{t.columns.group}</th>
              <th className="px-3 py-3 font-medium">{t.columns.phone}</th>
              <th className="px-3 py-3 font-medium">{t.columns.status}</th>
              <th className="px-3 py-3 font-medium">{t.columns.rsvp}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.group_id} className="border-t">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={r.display_name}
                    disabled={!r.phone_e164 || r.opted_out}
                    checked={selected.has(r.group_id)}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(r.group_id)) n.delete(r.group_id);
                        else n.add(r.group_id);
                        return n;
                      })
                    }
                  />
                </td>
                <td className="px-3 py-2 font-medium">{r.display_name}</td>
                <td className="px-3 py-2 tabular-nums">
                  {r.phone_e164 ?? <span className="text-destructive">{t.noPhone}</span>}
                  {r.opted_out && <span className="ml-2 text-xs text-destructive">{t.optedOut}</span>}
                </td>
                <td className="px-3 py-2">
                  {r.last_status ? (
                    <span title={r.last_error ?? undefined} className={cn("rounded-full px-2 py-0.5 text-xs", tone[r.last_status])}>
                      {t.statuses[r.last_status as keyof typeof t.statuses] ?? r.last_status}
                      {r.last_channel === "wa_me_manual" ? ` (${t.manualChannel})` : ""}
                    </span>
                  ) : (
                    t.never
                  )}
                  {r.last_at_label && <span className="ml-2 text-xs text-muted-foreground">{r.last_at_label}</span>}
                  {r.last_status === "fallido" && r.last_error && <p className="text-xs text-destructive">{r.last_error}</p>}
                </td>
                <td className="px-3 py-2">
                  <RsvpStatusBadge status={r.rsvp} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
