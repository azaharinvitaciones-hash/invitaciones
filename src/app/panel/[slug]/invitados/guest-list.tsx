"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { getMessages } from "@/i18n";
import type { PanelGroup } from "@/lib/panel/repo";

const t = getMessages();

export function GuestList({ slug, groups }: { slug: string; groups: PanelGroup[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [tag, setTag] = useState("");
  const [table, setTable] = useState("");
  const tags = useMemo(() => [...new Set(groups.flatMap((g) => g.tags))].sort(), [groups]);
  const tables = useMemo(() => [...new Set(groups.map((g) => g.table_name).filter((x): x is string => Boolean(x)))].sort(), [groups]);

  const filtered = groups.filter((g) => {
    const n = q.trim().toLowerCase();
    if (n && !g.display_name.toLowerCase().includes(n) && !(g.phone_e164 ?? "").includes(n.replace(/\D/g, "") || "§")) return false;
    if (status && g.status !== status) return false;
    if (tag && !g.tags.includes(tag)) return false;
    if (table && g.table_name !== table) return false;
    return true;
  });
  const g = t.panel.guests;
  const sel = "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative col-span-2 sm:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={g.search} aria-label={g.search} className={`${sel} pl-9`} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={g.filterStatus} className={sel}>
          <option value="">{g.filterStatus}: {g.all}</option>
          {(["confirmado", "pendiente", "rechazado"] as const).map((s) => (
            <option key={s} value={s}>
              {t.rsvpStatus[s]}
            </option>
          ))}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label={g.filterTag} className={sel}>
          <option value="">{g.filterTag}: {g.all}</option>
          {tags.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
        {tables.length > 0 && (
          <select value={table} onChange={(e) => setTable(e.target.value)} aria-label={g.filterTable} className={sel}>
            <option value="">{g.filterTable}: {g.all}</option>
            {tables.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {g.count(filtered.length)}
      </p>
      {!groups.length ? (
        <p className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{g.empty}</p>
      ) : !filtered.length ? (
        <p className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{g.noResults}</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {filtered.map((x) => (
            <li key={x.id}>
              <Link href={`/panel/${slug}/invitados/${x.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{x.display_name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {x.status === "confirmado" ? g.going(x.attending_count) : g.seats(x.seats_allocated)}
                    {x.table_name ? ` · ${x.table_name}` : ""}
                    {x.status === "pendiente" ? ` · ${x.first_opened_at ? g.opened : g.notOpened}` : ""}
                  </span>
                </span>
                <RsvpStatusBadge status={x.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
