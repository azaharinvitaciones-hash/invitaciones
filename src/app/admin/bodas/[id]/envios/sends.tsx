"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import type { SendRow, Skipped, TemplateRow } from "@/lib/whatsapp/queue";
import { paramsFor, renderTemplate } from "@/lib/whatsapp/templates";
import {
  manualLinksAction,
  markSentAction,
  queueInvitationsAction,
  retryFailedAction,
  setTemplateApprovedAction,
} from "@/app/admin/actions";
import { CustomMessage, type CustomMessageContext } from "./custom-message";
import { toastResult } from "./toast-result";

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
const TOTALS = ["en_cola", "enviado", "entregado", "leido", "fallido"] as const;

export type SendView = SendRow & { last_at_label: string | null };

const matches = (r: SendView, f: Filter) =>
  f === "unsent" ? !r.invitation_sent_at : f === "pending" ? r.rsvp === "pendiente" : f === "failed" ? r.last_status === "fallido" : true;
const isUncertain = (r: SendView) => r.last_status === "fallido" && r.last_error_code === "SIN_CONFIRMAR";
const canRetry = (r: SendView) => r.last_status === "fallido" && !isUncertain(r) && !r.last_is_reminder && r.last_channel === "whatsapp_api";
const waiting = (r: SendView) => r.last_status === "en_cola";

/** Mismos filtros que aplica el servidor, para mostrar el total antes de confirmar. */
function plan(rows: SendView[]) {
  const skipped: Skipped = { noPhone: 0, optedOut: 0, noConsent: 0, already: 0 };
  const ok = rows.filter((r) => {
    if (!r.phone_e164) skipped.noPhone++;
    else if (r.opted_out) skipped.optedOut++;
    else if (!r.consent) skipped.noConsent++;
    else if (r.invitation_sent_at || waiting(r) || isUncertain(r)) skipped.already++;
    else return true;
    return false;
  });
  return { ok, skipped };
}

export function Sends({
  weddingId,
  rows,
  templates: allTemplates,
  custom,
  eventDate,
  live,
  dailyLimit,
  canApprove,
}: {
  weddingId: string;
  rows: SendView[];
  templates: TemplateRow[];
  custom: CustomMessageContext;
  eventDate: string;
  /** Envíos reales activados (si no, se simula). */
  live: boolean;
  dailyLimit: number;
  canApprove: boolean;
}) {
  const templates = allTemplates.filter((x) => x.purpose === "invitacion");
  const [filter, setFilter] = useState<Filter>(rows.some((r) => !r.invitation_sent_at) ? "unsent" : "pending");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [schedule, setSchedule] = useState("");
  const [links, setLinks] = useState<Link[] | null>(null);
  /** Envío por confirmar. El requestId hace que repetir el clic no cree otro. */
  const [confirming, setConfirming] = useState<{ requestId: string; ids: string[] } | null>(null);
  const [pending, start] = useTransition();

  const visible = useMemo(() => rows.filter((r) => matches(r, filter)), [rows, filter]);
  const selectable = visible.filter((r) => r.phone_e164 && !r.opted_out);
  const ids = [...selected].filter((id) => visible.some((r) => r.group_id === id));
  const reachable = rows.filter((r) => r.phone_e164 && !r.opted_out && r.consent);
  const everyone = plan(rows);
  const retryable = rows.filter(canRetry);

  const tpl = templates.find((x) => x.id === templateId);
  const blocked = live && !tpl?.approved;
  const toSend = confirming ? plan(rows.filter((r) => confirming.ids.includes(r.group_id))) : null;
  const sample = toSend?.ok[0];
  const vars = sample
    ? { groupName: sample.display_name, coupleTitle: custom.coupleTitle, eventDate, link: `${custom.siteUrl}/i/…`, path: "i/…" }
    : null;
  const ask = (groupIds: string[]) => setConfirming({ requestId: crypto.randomUUID(), ids: groupIds });

  const retry = (groupIds: string[], force = false) =>
    start(async () => {
      const r = await retryFailedAction(weddingId, groupIds, crypto.randomUUID(), force);
      if (r.ok) toastResult(r.data);
      else toast.error(r.error);
    });
  const openManual = (groupIds: string[]) =>
    start(async () => {
      const r = await manualLinksAction(weddingId, groupIds, templateId);
      if (r.ok) setLinks(r.data);
      else toast.error(r.error);
    });

  return (
    <div className="space-y-4">
      <section aria-label={t.totals} className="flex flex-wrap gap-2 text-sm">
        {TOTALS.map((s) => (
          <span key={s} className={cn("rounded-full px-3 py-1", tone[s])}>
            {t.statuses[s]}: <strong className="tabular-nums">{rows.filter((r) => r.last_status === s && !r.last_simulated).length}</strong>
          </span>
        ))}
        <span className="rounded-full border px-3 py-1">
          {t.noConsent}: <strong className="tabular-nums">{rows.filter((r) => r.phone_e164 && !r.consent && !r.opted_out).length}</strong>
        </span>
        <span className="rounded-full border px-3 py-1">
          {t.optedOut}: <strong className="tabular-nums">{rows.filter((r) => r.opted_out).length}</strong>
        </span>
      </section>

      <CustomMessage
        weddingId={weddingId}
        context={custom}
        sendableCount={reachable.length}
        selectedIds={ids.filter((id) => reachable.some((r) => r.group_id === id))}
        sample={reachable[0] ?? null}
        live={live}
        dailyLimit={dailyLimit}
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
            {t.filter[f]} ({rows.filter((r) => matches(r, f)).length})
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr] sm:items-end">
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
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!ids.length || pending || !templateId || blocked} onClick={() => ask(ids)}>
            {pending ? t.sending : t.send(ids.length)}
          </Button>
          <Button variant="outline" disabled={!everyone.ok.length || pending || !templateId || blocked} onClick={() => ask(everyone.ok.map((r) => r.group_id))}>
            {t.sendAll(everyone.ok.length)}
          </Button>
          {retryable.length > 0 && (
            <Button variant="outline" disabled={pending || blocked} onClick={() => retry(retryable.map((r) => r.group_id))}>
              {t.retryAll(retryable.length)}
            </Button>
          )}
          <Button variant="outline" disabled={!ids.length || pending || !templateId} onClick={() => openManual(ids)}>
            {t.manual}
          </Button>
        </div>
        {blocked && <p className="text-sm text-muted-foreground">{t.notApproved}</p>}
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
                    disabled={pending}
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
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label={t.selectAll}
                  checked={selectable.length > 0 && ids.length === selectable.length}
                  onChange={(e) => setSelected(e.target.checked ? new Set(selectable.map((r) => r.group_id)) : new Set())}
                />
              </th>
              <th className="px-3 py-3 font-medium">{t.columns.group}</th>
              <th className="px-3 py-3 font-medium">{t.columns.phone}</th>
              <th className="px-3 py-3 font-medium">{t.columns.status}</th>
              <th className="px-3 py-3 font-medium">{t.columns.rsvp}</th>
              <th className="px-3 py-3 font-medium">{t.columns.actions}</th>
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
                  {r.opted_out ? (
                    <span className="ml-2 text-xs text-destructive">{t.optedOut}</span>
                  ) : (
                    r.phone_e164 && !r.consent && <span className="ml-2 text-xs text-muted-foreground">{t.noConsent}</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {r.last_status ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", tone[r.last_status])}>
                      {t.statuses[r.last_status as keyof typeof t.statuses] ?? r.last_status}
                      {r.last_channel === "wa_me_manual" ? ` (${t.manualChannel})` : ""}
                      {r.last_simulated ? ` (${t.simulated})` : ""}
                      {r.last_is_reminder ? ` · ${t.reminder}` : ""}
                    </span>
                  ) : (
                    t.never
                  )}
                  {r.last_at_label && <span className="ml-2 text-xs text-muted-foreground">{r.last_at_label}</span>}
                  {r.last_error && (r.last_status === "fallido" || r.last_status === "en_cola") && (
                    <p className="max-w-xs text-xs text-destructive">{r.last_error}</p>
                  )}
                </td>
                <td className="px-3 py-2">
                  <RsvpStatusBadge status={r.rsvp} />
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {canRetry(r) && (
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => retry([r.group_id])}>
                      {t.retry}
                    </Button>
                  )}
                  {isUncertain(r) && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => {
                        if (confirm(t.forceConfirm)) retry([r.group_id], true);
                      }}
                    >
                      {t.forceRetry}
                    </Button>
                  )}
                  {r.phone_e164 && !r.opted_out && templateId && (
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => openManual([r.group_id])}>
                      {t.waMe}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canApprove && (
        <section className="space-y-2 rounded-xl border bg-card p-4">
          <h2 className="font-medium">{t.templates}</h2>
          <p className="text-sm text-muted-foreground">{t.templatesHint}</p>
          <ul className="space-y-1 text-sm">
            {[
              ...allTemplates.map((x) => ({ id: x.id, name: `${x.name} (${x.language})`, approved: x.approved })),
              ...(custom.templateId ? [{ id: custom.templateId, name: "mensaje_personalizado (es)", approved: custom.approved }] : []),
            ].map((x) => (
              <li key={x.id}>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={x.approved}
                    disabled={pending}
                    onChange={(e) => {
                      const approved = e.target.checked;
                      start(async () => {
                        const r = await setTemplateApprovedAction(x.id, approved);
                        if (!r.ok) toast.error(r.error);
                      });
                    }}
                  />
                  {x.name}
                  <span className="text-xs text-muted-foreground">{x.approved ? t.approved : t.pendingApproval}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog open={confirming !== null} onOpenChange={(o) => !o && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.confirmTitle}</DialogTitle>
            <DialogDescription>
              {t.confirmTotal(toSend?.ok.length ?? 0)} {schedule ? t.confirmWhen(schedule) : ""} {live ? t.confirmLimit(dailyLimit) : t.confirmMock}
            </DialogDescription>
          </DialogHeader>
          {toSend && Object.values(toSend.skipped).some(Boolean) && (
            <p className="text-sm text-muted-foreground">
              {t.excluded}{" "}
              {(Object.keys(toSend.skipped) as (keyof Skipped)[])
                .filter((k) => toSend.skipped[k])
                .map((k) => t.reasons[k](toSend.skipped[k]))
                .join(" · ")}
            </p>
          )}
          {tpl && vars && sample && (
            <div className="space-y-1 text-sm">
              <span className="text-muted-foreground">{t.preview(sample.display_name)}</span>
              <div className="rounded-lg rounded-tl-none border bg-success/10 p-3 whitespace-pre-wrap">
                {renderTemplate(tpl.body_preview, paramsFor(tpl.variables, vars))}
                {tpl.button_variable && <p className="mt-2 border-t pt-2 text-center font-medium">{t.buttonPreview}</p>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>
              {t.cancel}
            </Button>
            <Button
              disabled={pending || !toSend?.ok.length}
              onClick={() =>
                start(async () => {
                  const r = await queueInvitationsAction(weddingId, confirming!.ids, templateId, schedule || null, confirming!.requestId);
                  setConfirming(null);
                  if (!r.ok) return void toast.error(r.error);
                  toastResult(r.data);
                  setSelected(new Set());
                })
              }
            >
              {pending ? t.sending : t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
