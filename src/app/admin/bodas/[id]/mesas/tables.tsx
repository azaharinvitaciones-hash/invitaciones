"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { assignTableAction, deleteTableAction, saveTableAction } from "@/app/admin/actions";

type Table = { id: string; name: string; capacity: number | null };
type Group = { id: string; display_name: string; table_id: string | null; status: string; attending_count: number; seats_allocated: number };

/** Mesas: alta, capacidad y asignación de grupos. Ocupación = confirmados (o cupos si aún no responden). */
export function TablesEditor({ weddingId, tables, groups, disabled }: { weddingId: string; tables: Table[]; groups: Group[]; disabled: boolean }) {
  const [pending, start] = useTransition();
  const [onlyFree, setOnlyFree] = useState(false);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error ?? "Error");
    });
  const load = (tableId: string) =>
    groups
      .filter((g) => g.table_id === tableId && g.status !== "rechazado")
      .reduce((s, g) => s + (g.status === "confirmado" ? g.attending_count : g.seats_allocated), 0);
  const visible = groups.filter((g) => g.status !== "rechazado" && (!onlyFree || !g.table_id));

  return (
    <fieldset disabled={disabled || pending} className="grid gap-6 disabled:opacity-60 lg:grid-cols-[1fr_1.4fr]">
      <section className="space-y-3">
        <h3 className="font-medium">Mesas</h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const form = e.currentTarget;
            run(async () => {
              const r = await saveTableAction(weddingId, { name: String(fd.get("name")), capacity: Number(fd.get("capacity")) || null });
              if (r.ok) form.reset();
              return r.ok ? { ok: true } : { ok: false, error: r.error };
            });
          }}
        >
          <Input name="name" placeholder="Nombre (p. ej. Mesa 1)" aria-label="Nombre de la mesa" required />
          <Input name="capacity" type="number" min={1} placeholder="Capacidad" aria-label="Capacidad" className="w-28" />
          <Button type="submit">Agregar</Button>
        </form>
        <ul className="grid gap-2 sm:grid-cols-2">
          {tables.map((t) => {
            const used = load(t.id);
            const over = t.capacity != null && used > t.capacity;
            return (
              <li key={t.id} className={cn("rounded-xl border bg-card p-3", over && "border-destructive")}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{t.name}</p>
                  <button type="button" aria-label={`Eliminar ${t.name}`} className="text-muted-foreground" onClick={() => run(() => deleteTableAction(weddingId, t.id).then((r) => (r.ok ? { ok: true } : { ok: false, error: r.error })))}>
                    ✕
                  </button>
                </div>
                <p className={cn("text-sm", over ? "text-destructive" : "text-muted-foreground")}>
                  {used}
                  {t.capacity ? ` / ${t.capacity}` : ""} personas
                </p>
                <ul className="mt-1 text-xs text-muted-foreground">
                  {groups.filter((g) => g.table_id === t.id).map((g) => (
                    <li key={g.id}>{g.display_name}</li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Asignar invitados</h3>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
            Solo sin mesa
          </label>
        </div>
        <ul className="divide-y rounded-xl border bg-card">
          {visible.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                {g.display_name}{" "}
                <span className="text-muted-foreground">· {g.status === "confirmado" ? `van ${g.attending_count}` : `${g.seats_allocated} cupos (pendiente)`}</span>
              </span>
              <select
                aria-label={`Mesa de ${g.display_name}`}
                value={g.table_id ?? ""}
                onChange={(e) => run(() => assignTableAction(weddingId, g.id, e.target.value || null).then((r) => (r.ok ? { ok: true } : { ok: false, error: r.error })))}
                className="h-8 rounded-md border bg-background px-2"
              >
                <option value="">Sin mesa</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </section>
    </fieldset>
  );
}
