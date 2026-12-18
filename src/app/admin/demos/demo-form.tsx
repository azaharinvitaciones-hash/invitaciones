"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMessages } from "@/i18n";
import { DemoShare } from "@/components/admin/demo-share";
import type { Catalog } from "@/lib/admin/catalog";
import { createDemoAction } from "../actions";
import { nativeSelect } from "@/components/admin/page-header";

const t = getMessages().admin.demos;

/** Generador de demo: 3 campos obligatorios. Objetivo: demo enviada en menos de 2 minutos. */
export function DemoForm({ templates, countries }: { templates: Catalog["templates"]; countries: Catalog["countries"] }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ url: string; title: string; phone: string } | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="space-y-4 rounded-xl border bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const payload = Object.fromEntries(fd.entries());
          start(async () => {
            const r = await createDemoAction(payload);
            if (!r.ok) return void toast.error(r.error);
            setResult({ url: r.data.url, title: r.data.title, phone: String(payload.leadPhone ?? "") });
            toast.success(t.ready);
          });
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="names">{t.names}</Label>
          <Input id="names" name="names" required placeholder={t.namesPlaceholder} autoFocus />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="date">{t.date}</Label>
            <Input id="date" name="date" type="date" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="templateCode">{t.template}</Label>
            <select id="templateCode" name="templateCode" className={nativeSelect}>
              {templates.map((tp) => (
                <option key={tp.code} value={tp.code}>
                  {tp.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">País y teléfono de la pareja (opcional)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="countryCode">{t.country}</Label>
              <select id="countryCode" name="countryCode" defaultValue="CO" className={nativeSelect}>
                {countries.map((c) => (
                  <option key={c.country_code} value={c.country_code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leadPhone">{t.leadPhone}</Label>
              <Input id="leadPhone" name="leadPhone" type="tel" placeholder="+57 300 123 4567" />
            </div>
          </div>
        </details>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? t.creating : t.create}
        </Button>
      </form>

      {result && (
        <div className="space-y-3 rounded-xl border border-success/40 bg-success/10 p-5" role="status">
          <p className="font-heading text-2xl">
            {t.ready} · {result.title}
          </p>
          <DemoShare url={result.url} names={result.title} phone={result.phone} />
        </div>
      )}
    </div>
  );
}
