"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RsvpStatusBadge } from "@/components/shared/status-badge";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { PhoneCountrySelect } from "@/components/admin/phone-country-select";
import { addTagAction, deleteGroupsAction, saveGroupAction, setConsentAction } from "@/app/admin/actions";

const t = getMessages().admin.guests;

export type GroupView = {
  id: string;
  display_name: string;
  phone_e164: string | null;
  email: string | null;
  seats_allocated: number;
  tags: string[];
  language: string | null;
  internal_notes: string | null;
  status: "pendiente" | "confirmado" | "rechazado";
  attending_count: number;
  people: string[];
  consent: boolean;
  opted_out: boolean;
  url: string;
};

export function GuestsManager({ weddingId, country, groups }: { weddingId: string; country: string; groups: GroupView[] }) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<GroupView | "new" | null>(null);
  const [tag, setTag] = useState("");
  const [pending, start] = useTransition();

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return groups;
    return groups.filter(
      (g) => g.display_name.toLowerCase().includes(n) || (g.phone_e164 ?? "").includes(n.replace(/\D/g, "") || "§") || g.tags.some((x) => x.includes(n)),
    );
  }, [q, groups]);
  const seats = groups.reduce((s, g) => s + g.seats_allocated, 0);
  const ids = [...selected];
  const changeConsent = (value: boolean) =>
    start(async () => {
      const r = await setConsentAction(weddingId, ids, value);
      if (!r.ok) return void toast.error(r.error);
      toast.success(t.consent.updated(r.data));
      setSelected(new Set());
    });

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl leading-tight font-medium">{t.title}</h2>
          <p className="text-sm text-muted-foreground">{t.totals(groups.length, seats)}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href={`/admin/bodas/${weddingId}/invitados/importar`}>{t.import}</Link>
          </Button>
          <Button onClick={() => setEditing("new")}>{t.add}</Button>
        </div>
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} className="max-w-md" />

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-accent/50 p-2 text-sm" role="region" aria-label="Acciones en lote">
          <span className="px-2">{t.selected(selected.size)}</span>
          <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder={t.tagPlaceholder} className="h-8 w-40" aria-label={t.addTag} />
          <Button
            size="sm"
            variant="outline"
            disabled={pending || !tag.trim()}
            onClick={() =>
              start(async () => {
                const r = await addTagAction(weddingId, ids, tag);
                if (r.ok) setTag("");
                else toast.error(r.error);
              })
            }
          >
            {t.addTag}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => {
              if (confirm(t.consent.confirmGrant(selected.size))) changeConsent(true);
            }}
          >
            {t.consent.grant}
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => changeConsent(false)}>
            {t.consent.revoke}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={pending}
            onClick={() => {
              if (!confirm(t.confirmDelete(selected.size))) return;
              start(async () => {
                const r = await deleteGroupsAction(weddingId, ids);
                if (r.ok) {
                  toast.success(t.deleted(r.data));
                  setSelected(new Set());
                } else toast.error(r.error);
              });
            }}
          >
            {t.delete}
          </Button>
        </div>
      )}

      {!groups.length ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{t.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    checked={selected.size > 0 && selected.size === filtered.length}
                    onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((g) => g.id)) : new Set())}
                  />
                </th>
                <th className="px-3 py-3 font-medium">{t.columns.group}</th>
                <th className="px-3 py-3 font-medium">{t.columns.phone}</th>
                <th className="px-3 py-3 font-medium">{t.consent.column}</th>
                <th className="px-3 py-3 font-medium">{t.columns.seats}</th>
                <th className="px-3 py-3 font-medium">{t.columns.tags}</th>
                <th className="px-3 py-3 font-medium">{t.columns.status}</th>
                <th className="px-3 py-3 font-medium">{t.columns.link}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((g) => (
                <tr key={g.id} className="border-t hover:bg-muted/30">
                  <td className="px-3 py-2">
                    <input type="checkbox" aria-label={g.display_name} checked={selected.has(g.id)} onChange={() => toggle(g.id)} />
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" className="text-left font-medium hover:underline" onClick={() => setEditing(g)}>
                      {g.display_name}
                    </button>
                    {g.people.length > 0 && <p className="text-xs text-muted-foreground">{g.people.join(", ")}</p>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{g.phone_e164 ?? "—"}</td>
                  <td className={cn("px-3 py-2 text-xs whitespace-nowrap", g.opted_out ? "text-destructive" : !g.consent && "text-muted-foreground")}>
                    {!g.phone_e164 ? "—" : g.opted_out ? t.consent.optedOut : g.consent ? t.consent.yes : t.consent.no}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {g.status === "confirmado" ? `${g.attending_count}/` : ""}
                    {g.seats_allocated}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {g.tags.map((x) => (
                        <span key={x} className="rounded-full bg-muted px-2 py-0.5 text-xs">
                          {x}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <RsvpStatusBadge status={g.status} />
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await navigator.clipboard.writeText(g.url);
                        toast.success(t.copied);
                      }}
                    >
                      {t.copyLink}
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <a href={g.url} target="_blank" rel="noopener noreferrer" aria-label={`${t.open} ${g.display_name}`}>
                        ↗
                      </a>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <GroupDialog weddingId={weddingId} country={country} group={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function GroupDialog({ weddingId, country, group, onClose }: { weddingId: string; country: string; group: GroupView | "new" | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const g = group && group !== "new" ? group : null;
  const f = t.form;
  return (
    <Dialog open={group !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{g ? t.edit : t.add}</DialogTitle>
        </DialogHeader>
        <form
          key={g?.id ?? "new"}
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const payload = {
              id: g?.id,
              displayName: fd.get("displayName"),
              phone: fd.get("phone"),
              phoneCountry: fd.get("phoneCountry"),
              waConsent: fd.get("waConsent") === "on",
              email: fd.get("email"),
              seats: fd.get("seats"),
              people: String(fd.get("people") ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
              tags: String(fd.get("tags") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
              language: fd.get("language") || null,
              internalNotes: fd.get("internalNotes"),
            };
            start(async () => {
              const r = await saveGroupAction(weddingId, payload);
              if (r.ok) {
                toast.success(t.saved);
                setError(null);
                onClose();
              } else setError(r.error);
            });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="g-name">{f.displayName}</Label>
            <Input id="g-name" name="displayName" required defaultValue={g?.display_name} />
            <p className="text-xs text-muted-foreground">{f.displayNameHint}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
            <div className="space-y-1.5">
              <Label htmlFor="g-phone">{f.phone}</Label>
              <Input id="g-phone" name="phone" type="tel" defaultValue={g?.phone_e164 ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-seats">{f.seats}</Label>
              <Input id="g-seats" name="seats" type="number" min={1} max={50} required defaultValue={g?.seats_allocated ?? 2} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-country">{f.phoneCountry}</Label>
            <PhoneCountrySelect id="g-country" name="phoneCountry" defaultValue={country} />
            <p className="text-xs text-muted-foreground">{f.phoneCountryHint}</p>
          </div>
          <div className="space-y-1">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="waConsent" defaultChecked={g?.consent ?? false} className="mt-1" />
              {t.consent.field}
            </label>
            <p className="text-xs text-muted-foreground">{t.consent.fieldHint}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-people">{f.people}</Label>
            <Textarea id="g-people" name="people" rows={3} defaultValue={g?.people.join("\n")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-tags">{f.tags}</Label>
              <Input id="g-tags" name="tags" defaultValue={g?.tags.join(", ")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-email">{f.email}</Label>
              <Input id="g-email" name="email" type="email" defaultValue={g?.email ?? ""} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="g-lang">{f.language}</Label>
              <select id="g-lang" name="language" defaultValue={g?.language ?? ""} className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="">—</option>
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-notes">{f.notes}</Label>
              <Input id="g-notes" name="internalNotes" defaultValue={g?.internal_notes ?? ""} />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {f.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {f.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
