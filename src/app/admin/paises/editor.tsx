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
    <div className="space-y-2 rounded-2xl border bg-card p-4">
      <p className="font-medium">
        {country.name} <span className="text-muted-foreground">({country.country_code})</span>
      </p>
      <label className="block space-y-1 text-sm">
        <span>Aviso de privacidad</span>
        <Textarea rows={5} value={privacy} onChange={(e) => setPrivacy(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Medios de pago (separados por coma)</span>
        <Input value={methods} onChange={(e) => setMethods(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span>1 USD ≈ … {country.currency} (para el precio aproximado en la landing)</span>
        <Input type="number" min={0} step="0.01" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
      </label>
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await saveCountryAction(country.country_code, privacy, methods, rate || null);
            if (r.ok) toast.success("Guardado");
            else toast.error(r.error);
          })
        }
      >
        Guardar
      </Button>
    </div>
  );
}
