"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMessages } from "@/i18n";
import type { GroupMatch, UnassignedRow } from "@/lib/whatsapp/unassigned";
import { assignUnassignedAction, discardUnassignedAction, searchGroupsAction } from "@/app/admin/actions";

const t = getMessages().admin.unassigned;
type Row = UnassignedRow & { received_label: string };

export function UnassignedList({ rows }: { rows: Row[] }) {
  if (!rows.length) {
    return <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{t.empty}</p>;
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <Item key={r.id} row={r} />
      ))}
    </ul>
  );
}

function Item({ row }: { row: Row }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<GroupMatch[] | null>(null);
  const [done, setDone] = useState<{ weddingId: string } | "discarded" | null>(null);
  const [pending, start] = useTransition();

  if (done === "discarded") return null;
  if (done) {
    return (
      <li className="rounded-xl border bg-card p-4 text-sm">
        {t.assigned}{" "}
        <Link className="underline underline-offset-4" href={`/admin/bodas/${done.weddingId}/bandeja`}>
          {t.openInbox}
        </Link>
      </li>
    );
  }

  return (
    <li className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">
          {row.profile_name || t.noName}
          <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{row.phone_e164 ?? t.hiddenPhone}</span>
        </p>
        <span className="text-xs text-muted-foreground">{row.received_label}</span>
      </div>
      <p className="rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-line">{row.body || "—"}</p>

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await searchGroupsAction(query);
            if (r.ok) setMatches(r.data);
            else toast.error(r.error);
          });
        }}
      >
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} className="max-w-xs" />
        <Button type="submit" variant="outline" size="sm" disabled={pending || query.trim().length < 2}>
          {t.find}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await discardUnassignedAction(row.id);
              if (r.ok) setDone("discarded");
              else toast.error(r.error);
            })
          }
        >
          {t.discard}
        </Button>
      </form>

      {matches && (
        <ul className="divide-y rounded-lg border text-sm">
          {!matches.length && <li className="px-3 py-2 text-muted-foreground">{t.noMatches}</li>}
          {matches.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                <span className="font-medium">{g.display_name}</span>
                <span className="ml-2 text-muted-foreground">
                  {g.wedding} · {g.phone_e164 ?? t.noPhone}
                </span>
              </span>
              <Button
                size="sm"
                disabled={pending || !g.phone_e164}
                onClick={() =>
                  start(async () => {
                    const r = await assignUnassignedAction(row.id, g.id);
                    if (r.ok) {
                      toast.success(t.assigned);
                      setDone({ weddingId: r.data });
                    } else toast.error(r.error);
                  })
                }
              >
                {t.assign}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
