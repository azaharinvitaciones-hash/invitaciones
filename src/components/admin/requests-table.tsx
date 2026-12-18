"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import type { ChangeRequestRow } from "@/lib/panel/repo";
import { updateRequestAction } from "@/app/admin/actions";
import { EmptyState, nativeSelect } from "@/components/admin/page-header";

const t = getMessages();
const STATUSES = ["abierta", "en_progreso", "resuelta", "rechazada"] as const;
const tone = { abierta: "bg-warning/20", en_progreso: "bg-accent", resuelta: "bg-success/20", rechazada: "bg-muted" } as const;

type Row = ChangeRequestRow & { created_label: string };

export function RequestsTable({ rows, showWedding }: { rows: Row[]; showWedding: boolean }) {
  if (!rows.length) return <EmptyState title={t.admin.requests.empty}>Cuando una pareja pida un cambio desde su panel, aparecerá aquí.</EmptyState>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <RequestItem key={r.id} r={r} showWedding={showWedding} />
      ))}
    </ul>
  );
}

function RequestItem({ r, showWedding }: { r: Row; showWedding: boolean }) {
  const a = t.admin.requests;
  const p = t.panel.requests;
  const [status, setStatus] = useState(r.status);
  const [counts, setCounts] = useState(r.counts_as_design_round);
  const [note, setNote] = useState(r.resolution_note ?? "");
  const [pending, start] = useTransition();
  const save = (assignToMe = false) =>
    start(async () => {
      const res = await updateRequestAction(r.id, { status, countsAsDesignRound: counts, resolutionNote: note, assignToMe });
      if (res.ok) toast.success(a.saved);
      else toast.error(res.error);
    });
  return (
    <li className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{r.title}</p>
          <p className="text-sm text-muted-foreground">
            {showWedding && (
              <>
                <Link href={`/admin/bodas/${r.wedding_id}/solicitudes`} className="underline underline-offset-2">
                  {r.wedding_title}
                </Link>{" "}
                ·{" "}
              </>
            )}
            {p.types[r.type]} · {a.requestedBy}: {r.requested_by_name ?? "—"} ·{" "}
            {r.created_label}
            {r.group_name ? ` · ${r.group_name}` : ""}
            {r.assigned_name ? ` · → ${r.assigned_name}` : ""}
          </p>
        </div>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs", tone[r.status])}>{p.status[r.status]}</span>
      </div>
      {r.body && <p className="text-sm whitespace-pre-line">{r.body}</p>}
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
        <select
          aria-label={a.status}
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className={nativeSelect}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {p.status[s]}
            </option>
          ))}
        </select>
        <Textarea rows={1} value={note} onChange={(e) => setNote(e.target.value)} placeholder={a.note} aria-label={a.note} />
        <div className="flex gap-2">
          {!r.assigned_to && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => save(true)}>
              {a.assign}
            </Button>
          )}
          <Button size="sm" disabled={pending} onClick={() => save()}>
            {a.save}
          </Button>
        </div>
      </div>
      {r.type === "diseno" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
          {a.countsRound}
        </label>
      )}
    </li>
  );
}
