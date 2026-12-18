"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BOOLEAN_FEATURES } from "@/lib/features";
import { saveAddonAction, savePlanAction } from "../actions";
import { nativeSelect } from "@/components/admin/page-header";

const FEATURE_LABEL: Record<string, string> = {
  named_passes: "Pases con nombre",
  qr_checkin: "Check-in con QR",
  wa_reminders: "Recordatorios por WhatsApp",
  menu_allergies: "Menú y alergias",
  gallery: "Galería",
  save_the_date: "Save the date",
  tables: "Mesas",
  itinerary: "Itinerario",
  photo_album: "Álbum QR",
  wa_inbox: "Bandeja de WhatsApp",
  second_language: "Segundo idioma",
  vertical_video: "Video vertical",
  express_delivery: "Entrega express",
  express_round: "Ronda express",
};

export type PlanRow = {
  code: string;
  name: string;
  description: string | null;
  price_usd: number;
  is_featured: boolean;
  is_active: boolean;
  features: Record<string, unknown>;
};

export function PlanEditor({ plan }: { plan: PlanRow }) {
  const [p, setP] = useState(plan);
  const [pending, start] = useTransition();
  const f = p.features;
  const setF = (k: string, v: unknown) => setP((x) => ({ ...x, features: { ...x.features, [k]: v } }));
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Nombre</span>
          <Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} className="h-9 font-medium text-foreground" />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Precio (USD)</span>
          <Input type="number" min={0} step="1" value={p.price_usd} onChange={(e) => setP({ ...p, price_usd: Number(e.target.value) })} className="h-9 tabular-nums text-foreground" />
        </label>
      </div>
      <label className="space-y-1 text-xs text-muted-foreground">
        <span>Descripción</span>
        <Textarea rows={2} value={p.description ?? ""} onChange={(e) => setP({ ...p, description: e.target.value })} className="text-foreground" />
      </label>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.is_active} onChange={(e) => setP({ ...p, is_active: e.target.checked })} /> Activo
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.is_featured} onChange={(e) => setP({ ...p, is_featured: e.target.checked })} /> «Recomendado»
        </label>
      </div>
      <fieldset className="grid gap-x-4 gap-y-1.5 border-t pt-3 text-sm sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <legend className="float-left col-span-full mb-1 w-full text-sm font-medium">Funciones incluidas</legend>
        {BOOLEAN_FEATURES.map((k) => (
          <label key={k} className="flex items-start gap-2 leading-snug [&>input]:mt-0.5">
            <input type="checkbox" checked={f[k] === true} onChange={(e) => setF(k, e.target.checked)} />
            {FEATURE_LABEL[k] ?? k}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 border-t pt-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Lista final</span>
          <select value={String(f.export_level ?? "basica")} onChange={(e) => setF("export_level", e.target.value)} className={`${nativeSelect} text-foreground`}>
            <option value="basica">Básica</option>
            <option value="completa">Completa</option>
          </select>
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Rondas de diseño</span>
          <Input className="h-9 tabular-nums text-foreground" type="number" min={0} max={10} value={Number(f.design_rounds ?? 1)} onChange={(e) => setF("design_rounds", Number(e.target.value))} />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Meses en línea</span>
          <Input className="h-9 tabular-nums text-foreground" type="number" min={1} max={36} value={Number(f.online_months ?? 6)} onChange={(e) => setF("online_months", Number(e.target.value))} />
        </label>
      </div>
      <Button
        className="mt-auto self-start"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await savePlanAction({ ...p, description: p.description ?? "" });
            if (r.ok) toast.success("Paquete guardado");
            else toast.error(r.error);
          })
        }
      >
        {pending ? "Guardando…" : `Guardar ${p.name}`}
      </Button>
    </div>
  );
}

export function AddonEditor({ addon }: { addon: { code: string; name: string; price_usd: number; is_active: boolean } }) {
  const [a, setA] = useState(addon);
  const [pending, start] = useTransition();
  return (
    <li className="grid items-center gap-3 py-3 sm:grid-cols-[1fr_7rem_auto_auto]">
      <Input className="h-9" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} aria-label="Nombre del complemento" />
      <Input type="number" min={0} className="h-9 tabular-nums" value={a.price_usd} onChange={(e) => setA({ ...a, price_usd: Number(e.target.value) })} aria-label="Precio USD" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={a.is_active} onChange={(e) => setA({ ...a, is_active: e.target.checked })} /> Activo
      </label>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await saveAddonAction(a);
            if (r.ok) toast.success("Complemento guardado");
            else toast.error(r.error);
          })
        }
      >
        Guardar
      </Button>
    </li>
  );
}
