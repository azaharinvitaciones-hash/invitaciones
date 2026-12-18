"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { getMessages } from "@/i18n";
import type { PanelGroup } from "@/lib/panel/repo";

const t = getMessages();

const STATUSES = ["confirmado", "pendiente", "rechazado"] as const;
export type GuestStatus = (typeof STATUSES)[number];
const DOT: Record<GuestStatus, string> = { confirmado: "bg-success", pendiente: "bg-warning", rechazado: "bg-destructive/70" };

export function GuestList({ slug, groups, initialStatus = "" }: { slug: string; groups: PanelGroup[]; initialStatus?: GuestStatus | "" }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<GuestStatus | "">(initialStatus);
  const [tag, setTag] = useState("");
  const [table, setTable] = useState("");
  const tags = useMemo(() => [...new Set(groups.flatMap((g) => g.tags))].sort(), [groups]);
  const tables = useMemo(() => [...new Set(groups.map((g) => g.table_name).filter((x): x is string => Boolean(x)))].sort(), [groups]);
  const counts = useMemo(() => {
    const c: Record<GuestStatus, number> = { confirmado: 0, pendiente: 0, rechazado: 0 };
    for (const x of groups) c[x.status] += 1;
    return c;
  }, [groups]);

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
  const chips: { value: GuestStatus | ""; label: string; n: number }[] = [
    { value: "", label: g.all, n: groups.length },
    ...STATUSES.map((s) => ({ value: s, label: t.rsvpStatus[s], n: counts[s] })),
  ];

  return (
    <div className="space-y-4">
      {/* Buscar y filtrar queda a mano mientras se recorre la lista en el teléfono. */}
      <div className="sticky top-14 z-20 -mx-4 space-y-2.5 border-b bg-background/95 px-4 pt-2 pb-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={g.search} aria-label={g.search} className={`${sel} pl-9 text-base sm:text-sm`} />
        </div>
        <div role="group" aria-label={g.filterStatus} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {chips.map(({ value, label, n }) => {
            const on = status === value;
            return (
              <button
                key={value || "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setStatus(value)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors ${
                  on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground active:bg-secondary"
                }`}
              >
                {value && <span aria-hidden className={`size-2 rounded-full ${DOT[value]}`} />}
                {label}
                <span className={`nums text-xs ${on ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{n}</span>
              </button>
            );
          })}
        </div>
        {(tags.length > 0 || tables.length > 0) && (
          <div className="grid grid-cols-2 gap-2 sm:max-w-md">
            {tags.length > 0 && (
              <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label={g.filterTag} className={sel}>
                <option value="">{g.filterTag}: {g.all}</option>
                {tags.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            )}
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
        <ul className="-mx-4 divide-y border-y bg-card sm:mx-0 sm:rounded-xl sm:border">
          {filtered.map((x) => (
            <li key={x.id}>
              <Link
                href={`/panel/${slug}/invitados/${x.id}`}
                className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50 active:bg-secondary/60"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{x.display_name}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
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
