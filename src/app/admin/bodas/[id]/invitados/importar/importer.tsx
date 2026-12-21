"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CountryCode } from "libphonenumber-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PhoneCountrySelect } from "@/components/admin/phone-country-select";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { guessMapping, IMPORT_FIELDS, validateRows, type ColumnMapping, type ImportField } from "@/lib/import/validate";
import { importGroupsAction, parseImportAction } from "@/app/admin/actions";

const t = getMessages().admin.import;
const REQUIRED: ImportField[] = ["display_name", "seats"];

export function Importer({
  weddingId,
  country: weddingCountry,
  existingPhones,
  existingNames,
}: {
  weddingId: string;
  country: CountryCode;
  existingPhones: string[];
  existingNames: string[];
}) {
  const router = useRouter();
  const [sheet, setSheet] = useState<{ name: string; headers: string[]; rows: string[][] } | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [country, setCountry] = useState<CountryCode>(weddingCountry);
  const [consent, setConsent] = useState(false);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [parsing, startParse] = useTransition();
  const [importing, startImport] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const result = useMemo(
    () => (sheet ? validateRows(sheet.rows, mapping, { defaultCountry: country, existingPhones, existingNames }) : null),
    [sheet, mapping, country, existingPhones, existingNames],
  );
  const visible = result ? result.rows.filter((r) => !onlyProblems || r.errors.length || r.warnings.length) : [];

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    setError(null);
    startParse(async () => {
      const r = await parseImportAction(fd);
      if (!r.ok) return setError(r.error);
      setSheet({ name: file.name, ...r.data });
      setMapping(guessMapping(r.data.headers));
    });
  };

  const msg = (code: string, ref?: number) => `${t.codes[code as keyof typeof t.codes]}${ref ? t.refRow(ref) : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl leading-tight font-medium">{t.title}</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{t.intro}</p>
        </div>
        <Button asChild variant="outline">
          <a href="/api/admin/plantilla-invitados">{t.downloadTemplate}</a>
        </Button>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center hover:bg-muted/30">
        <span className="font-medium">{parsing ? t.parsing : sheet ? sheet.name : t.choose}</span>
        <span className="text-xs text-muted-foreground">.xlsx · .csv</span>
        <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {sheet && result && (
        <>
          <section className="space-y-3 rounded-xl border bg-card p-5">
            <h3 className="font-medium">{t.mapping}</h3>
            <div className="max-w-sm space-y-1 text-sm">
              <label htmlFor="import-country">{t.phoneCountry}</label>
              <PhoneCountrySelect id="import-country" value={country} onChange={(e) => setCountry(e.target.value as CountryCode)} />
              <p className="text-xs text-muted-foreground">{t.phoneCountryHint}</p>
            </div>
            <p className="text-sm text-muted-foreground">{t.mappingHint}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {IMPORT_FIELDS.map((field) => (
                <label key={field} className="space-y-1 text-sm">
                  <span>
                    {t.fields[field]} {REQUIRED.includes(field) && <span className="text-xs text-muted-foreground">({t.required})</span>}
                  </span>
                  <select
                    value={mapping[field] ?? ""}
                    onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value === "" ? null : Number(e.target.value) }))}
                    className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">{t.notMapped}</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium" role="status">
                {t.summary(result.valid, result.withErrors, result.withWarnings, result.totalSeats)}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
                {t.onlyErrors}
              </label>
            </div>
            {result.withErrors > 0 && <p className="text-sm text-muted-foreground">{t.errorsTitle}</p>}
            <div className="max-h-[28rem] overflow-auto rounded-xl border bg-card">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-muted text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t.row}</th>
                    <th className="px-3 py-2 font-medium">{t.fields.display_name}</th>
                    <th className="px-3 py-2 font-medium">{t.fields.phone}</th>
                    <th className="px-3 py-2 font-medium">{t.fields.seats}</th>
                    <th className="px-3 py-2 font-medium">{t.fields.tags}</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {visible.slice(0, 1000).map((r) => {
                    const raw = sheet.rows[r.line - 2] ?? [];
                    const cell = (f: ImportField) => (mapping[f] != null ? raw[mapping[f]!] : "");
                    return (
                      <tr key={r.line} className={cn("border-t align-top", r.errors.length ? "bg-destructive/5" : r.warnings.length ? "bg-warning/10" : "")}>
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">{r.line}</td>
                        <td className="px-3 py-2">{r.data?.display_name ?? cell("display_name")}</td>
                        <td className="px-3 py-2 tabular-nums">{r.data?.phone_e164 ?? cell("phone")}</td>
                        <td className="px-3 py-2 tabular-nums">{r.data?.seats_allocated ?? cell("seats")}</td>
                        <td className="px-3 py-2">{r.data?.tags.join(", ")}</td>
                        <td className="px-3 py-2 text-xs">
                          {r.errors.map((e, i) => (
                            <p key={`e${i}`} className="text-destructive">
                              ✕ {msg(e.code, e.ref)}
                            </p>
                          ))}
                          {r.warnings.map((w, i) => (
                            <p key={`w${i}`} className="text-muted-foreground">
                              ! {msg(w.code, w.ref)}
                            </p>
                          ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="space-y-1">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                {t.consent}
              </label>
              <p className="text-xs text-muted-foreground">{t.consentHint}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button asChild variant="outline">
                <Link href={`/admin/bodas/${weddingId}/invitados`}>{getMessages().common.back}</Link>
              </Button>
              <Button
                disabled={!result.valid || importing}
                onClick={() =>
                  startImport(async () => {
                    const r = await importGroupsAction(weddingId, sheet.rows, mapping, { country, waConsent: consent });
                    if (!r.ok) return void toast.error(r.error);
                    toast.success(t.done(r.data.imported));
                    router.push(`/admin/bodas/${weddingId}/invitados`);
                  })
                }
              >
                {importing ? t.importing : t.confirm(result.valid)}
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
