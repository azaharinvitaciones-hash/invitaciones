"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveCountryAction } from "../actions";

export function CountryEditor({ country }: { country: { country_code: string; name: string; currency: string; usd_rate: number | null; privacy_notice_md: string; payment_methods: string[] } }) {
  const [privacy, setPrivacy] = useState(country.privacy_notice_md);
  const [methods, setMethods] = useState(country.payment_methods.join(", "));
  const [rate, setRate] = useState(country.usd_rate ?? 0);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="font-heading text-2xl leading-tight font-medium">
        {country.name} <span className="font-sans text-sm text-muted-foreground">{country.country_code} · {country.currency}</span>
      </h2>
      <label className="block space-y-1 text-sm">
        <span className="text-xs text-muted-foreground">Aviso de privacidad</span>
        <Textarea rows={5} value={privacy} onChange={(e) => setPrivacy(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-xs text-muted-foreground">Medios de pago (separados por coma)</span>
        <Input className="h-9" value={methods} onChange={(e) => setMethods(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-xs text-muted-foreground">1 USD ≈ … {country.currency} (para el precio aproximado en la landing)</span>
        <Input className="h-9 tabular-nums" type="number" min={0} step="0.01" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
      </label>
      <Button
        className="mt-auto self-start"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await saveCountryAction(country.country_code, privacy, methods, rate || null);
            if (r.ok) toast.success("Guardado");
            else toast.error(r.error);
          })
        }
      >
        {pending ? "Guardando…" : `Guardar ${country.name}`}
      </Button>
    </div>
  );
}
