"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMessages } from "@/i18n";
import type { TemplateRow } from "@/lib/whatsapp/queue";
import { runSchedulerNowAction, saveRemindersAction } from "@/app/admin/actions";

const t = getMessages().admin.whatsapp.reminders;
type Rule = { days: number; templateId: string | null; maxAttempts: number; active: boolean };

export function RemindersEditor({
  weddingId,
  rules: initial,
  window: initialWindow,
  templates,
  disabled,
}: {
  weddingId: string;
  rules: Rule[];
  window: { from: string; to: string };
  templates: TemplateRow[];
  disabled: boolean;
}) {
  const [rules, setRules] = useState<Rule[]>(initial);
  const [win, setWin] = useState(initialWindow);
  const [pending, start] = useTransition();
  const reminderTemplates = templates.filter((x) => x.purpose === "recordatorio");
  const update = (i: number, patch: Partial<Rule>) => setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <fieldset disabled={disabled} className="space-y-4 rounded-xl border bg-card p-4 disabled:opacity-60">
      <ul className="space-y-2">
        {rules.map((r, i) => (
          <li key={i} className="grid items-center gap-2 sm:grid-cols-[7rem_1fr_6rem_auto_auto]">
            <Input type="number" min={0} max={120} value={r.days} aria-label={t.days} onChange={(e) => update(i, { days: Number(e.target.value) })} />
            <select
              aria-label={t.template}
              value={r.templateId ?? ""}
              onChange={(e) => update(i, { templateId: e.target.value || null })}
              className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 w-auto"
            >
              <option value="">{t.template}: automática</option>
              {reminderTemplates.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.language})
                </option>
              ))}
            </select>
            <Input type="number" min={1} max={5} value={r.maxAttempts} aria-label={t.attempts} title={t.attempts} onChange={(e) => update(i, { maxAttempts: Number(e.target.value) })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={r.active} onChange={(e) => update(i, { active: e.target.checked })} />
              {t.active}
            </label>
            <Button type="button" variant="ghost" size="sm" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))} aria-label="Quitar">
              ✕
            </Button>
            <p className="text-xs text-muted-foreground sm:col-span-5">{t.rule(r.days)}</p>
          </li>
        ))}
      </ul>
      {rules.length < 6 && (
        <Button type="button" variant="outline" size="sm" onClick={() => setRules((rs) => [...rs, { days: 1, templateId: null, maxAttempts: 1, active: true }])}>
          + {t.addRule}
        </Button>
      )}
      <div className="grid gap-2 sm:grid-cols-[auto_8rem_8rem] sm:items-end">
        <div>
          <p className="text-sm font-medium">{t.window}</p>
          <p className="text-xs text-muted-foreground">{t.windowHint}</p>
        </div>
        <label className="space-y-1 text-sm">
          <span>{t.from}</span>
          <Input type="time" value={win.from} onChange={(e) => setWin((w) => ({ ...w, from: e.target.value }))} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t.to}</span>
          <Input type="time" value={win.to} onChange={(e) => setWin((w) => ({ ...w, to: e.target.value }))} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveRemindersAction(weddingId, { rules, window: win });
              if (r.ok) toast.success(t.saved);
              else toast.error(r.error);
            })
          }
        >
          {t.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await runSchedulerNowAction();
              if (r.ok) toast.success(t.ran(r.data.planned, r.data.sent));
            })
          }
        >
          {t.runNow}
        </Button>
      </div>
    </fieldset>
  );
}
