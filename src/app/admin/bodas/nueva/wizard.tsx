"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";
import { weddingSlug } from "@/lib/slug";
import { createWeddingSchema } from "@/lib/weddings/schemas";
import type { Catalog } from "@/lib/admin/catalog";
import { createWeddingAction } from "../../actions";

type FormIn = z.input<typeof createWeddingSchema>;
type FormOut = z.output<typeof createWeddingSchema>;

const t = getMessages().admin.wizard;
const STEP_FIELDS: FieldPath<FormIn>[][] = [
  ["eventType", "partner1", "partner2", "displayTitle", "slug"],
  ["countryCode", "timezone", "date", "time", "venues", "dressCode", "coupleContactPhone"],
  ["planCode", "addonCodes", "languages", "payment"],
  ["templateCode", "paletteKey", "rsvpDeadline"],
  ["clientEmails"],
  [],
];

const TIMEZONES =
  typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone").filter((z) => z.startsWith("America/") || z.startsWith("Europe/"))
    : [];

function Field({ label, error, hint, children, htmlFor }: { label: string; error?: string; hint?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function WeddingWizard({
  catalog,
  isSuperAdmin,
  defaults,
  demoId,
}: {
  catalog: Catalog;
  isSuperAdmin: boolean;
  defaults: Partial<FormIn>;
  demoId?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(demoId));

  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(createWeddingSchema),
    mode: "onTouched",
    defaultValues: {
      eventType: "boda",
      partner1: "",
      partner2: "",
      displayTitle: "",
      slug: "",
      countryCode: "CO",
      timezone: "America/Bogota",
      date: "",
      time: "16:00",
      venues: [
        { kind: "ceremonia", name: "", address: "", mapsUrl: "", time: "16:00", notes: "" },
        { kind: "recepcion", name: "", address: "", mapsUrl: "", time: "18:00", notes: "" },
      ],
      dressCode: "",
      planCode: catalog.plans.find((p) => p.is_featured)?.code ?? catalog.plans[0]?.code ?? "",
      addonCodes: [],
      templateCode: catalog.templates[0]?.code ?? "",
      paletteKey: catalog.templates[0]?.palettes[0]?.key ?? "",
      rsvpDeadline: "",
      languages: ["es"],
      coupleContactPhone: "",
      payment: isSuperAdmin ? { status: "pagado", provider: "whop", reference: "", amountUsd: null } : undefined,
      clientEmails: [],
      ...defaults,
      fromDemoId: demoId,
    },
  });
  const { register, control, setValue, getValues, formState } = form;
  const errors = formState.errors;
  const venues = useFieldArray({ control, name: "venues" });
  const [eventType, p1, p2, date, planCode, addonCodes, templateCode, paletteKey, languages] = useWatch({
    control,
    name: ["eventType", "partner1", "partner2", "date", "planCode", "addonCodes", "templateCode", "paletteKey", "languages"],
  });

  // Slug automático a partir de los nombres (hasta que se edite a mano)
  useEffect(() => {
    if (!slugTouched && p1) setValue("slug", weddingSlug(p1, eventType === "boda" ? p2 : null));
  }, [p1, p2, eventType, slugTouched, setValue]);

  // Fecha límite sugerida: 3 semanas antes
  useEffect(() => {
    if (date && !getValues("rsvpDeadline")) {
      const d = new Date(`${date}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 21);
      setValue("rsvpDeadline", d.toISOString().slice(0, 10));
    }
  }, [date, getValues, setValue]);

  const plan = catalog.plans.find((p) => p.code === planCode);
  const template = catalog.templates.find((tp) => tp.code === templateCode);
  const total = useMemo(
    () => (plan?.price_usd ?? 0) + catalog.addons.filter((a) => (addonCodes ?? []).includes(a.code)).reduce((s, a) => s + a.price_usd, 0),
    [plan, addonCodes, catalog.addons],
  );
  useEffect(() => {
    if (isSuperAdmin) setValue("payment.amountUsd", total);
  }, [total, isSuperAdmin, setValue]);

  const next = async () => {
    const ok = await form.trigger(STEP_FIELDS[step]);
    if (ok) setStep((s) => Math.min(s + 1, STEP_FIELDS.length - 1));
  };

  const submit = form.handleSubmit((values) => {
    startTransition(async () => {
      const res = await createWeddingAction(values);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t.created);
      res.data.inviteErrors.forEach((e) => toast.error(e));
      router.push(`/admin/bodas/${res.data.id}`);
    });
  });

  const err = (path: string) => {
    const parts = path.split(".");
    let cur: unknown = errors;
    for (const p of parts) cur = (cur as Record<string, unknown> | undefined)?.[p];
    return (cur as { message?: string } | undefined)?.message;
  };

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-8">
      <ol className="flex flex-wrap gap-2" aria-label="Pasos">
        {t.steps.map((label, i) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => i < step && setStep(i)}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "bg-accent" : "text-muted-foreground",
              )}
            >
              {i + 1}. {label}
            </button>
          </li>
        ))}
      </ol>

      <div className="rounded-xl border bg-card p-5 sm:p-8">
        {step === 0 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.eventType}>
              <div className="flex gap-2">
                {(["boda", "quince"] as const).map((et) => (
                  <label key={et} className={cn("flex-1 cursor-pointer rounded-lg border p-3 text-center", eventType === et && "border-primary bg-accent")}>
                    <input type="radio" value={et} {...register("eventType")} className="sr-only" />
                    {t.eventTypes[et]}
                  </label>
                ))}
              </div>
            </Field>
            <div />
            <Field label={t.partner1} error={err("partner1")} htmlFor="p1">
              <Input id="p1" {...register("partner1")} autoFocus />
            </Field>
            {eventType === "boda" && (
              <Field label={t.partner2} error={err("partner2")} htmlFor="p2">
                <Input id="p2" {...register("partner2")} />
              </Field>
            )}
            <Field label={t.displayTitle} hint={t.displayTitleHint} htmlFor="dt">
              <Input id="dt" {...register("displayTitle")} placeholder={[p1, p2].filter(Boolean).join(" & ")} />
            </Field>
            <Field label={t.slug} error={err("slug")} htmlFor="slug">
              <Input id="slug" {...register("slug", { onChange: () => setSlugTouched(true) })} />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-4">
              <Field label={t.country} htmlFor="country">
                <select
                  id="country"
                  className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                  {...register("countryCode", {
                    onChange: (e) => {
                      const c = catalog.countries.find((x) => x.country_code === e.target.value);
                      if (c) setValue("timezone", c.default_timezone);
                    },
                  })}
                >
                  {catalog.countries.map((c) => (
                    <option key={c.country_code} value={c.country_code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t.timezone} error={err("timezone")} htmlFor="tz">
                <Input id="tz" list="tz-list" {...register("timezone")} />
                <datalist id="tz-list">
                  {TIMEZONES.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
              </Field>
              <Field label={t.date} error={err("date")} htmlFor="date">
                <Input id="date" type="date" {...register("date")} />
              </Field>
              <Field label={t.time} error={err("time")} htmlFor="time">
                <Input id="time" type="time" {...register("time")} />
              </Field>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">{t.venues}</legend>
              <p className="text-xs text-muted-foreground">{t.coordsHint}</p>
              {venues.fields.map((v, i) => (
                <div key={v.id} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-6">
                  <select className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 w-auto" aria-label={`${t.venues} ${i + 1}`} {...register(`venues.${i}.kind`)}>
                    {(["ceremonia", "recepcion", "otro"] as const).map((k) => (
                      <option key={k} value={k}>
                        {t.venueKinds[k]}
                      </option>
                    ))}
                  </select>
                  <Input className="sm:col-span-2" placeholder={t.venueName} aria-label={`${t.venueName} ${i + 1}`} {...register(`venues.${i}.name`)} />
                  <Input className="sm:col-span-2" placeholder={t.venueAddress} aria-label={`${t.venueAddress} ${i + 1}`} {...register(`venues.${i}.address`)} />
                  <Input type="time" aria-label={`${t.venueTime} ${i + 1}`} {...register(`venues.${i}.time`)} />
                  <Input className="sm:col-span-3" placeholder={t.venueMaps} aria-label={`${t.venueMaps} ${i + 1}`} {...register(`venues.${i}.mapsUrl`)} />
                  <Input type="number" step="any" placeholder={t.venueLat} aria-label={`${t.venueLat} ${i + 1}`} {...register(`venues.${i}.lat`, { setValueAs: (x) => (x === "" || x == null ? null : Number(x)) })} />
                  <Input type="number" step="any" placeholder={t.venueLng} aria-label={`${t.venueLng} ${i + 1}`} {...register(`venues.${i}.lng`, { setValueAs: (x) => (x === "" || x == null ? null : Number(x)) })} />
                  <Button type="button" variant="ghost" onClick={() => venues.remove(i)}>
                    {t.removeVenue}
                  </Button>
                  {(err(`venues.${i}.name`) || err(`venues.${i}.mapsUrl`)) && (
                    <p role="alert" className="text-xs text-destructive sm:col-span-6">
                      {err(`venues.${i}.name`) ?? err(`venues.${i}.mapsUrl`)}
                    </p>
                  )}
                </div>
              ))}
              {venues.fields.length < 4 && (
                <Button type="button" variant="outline" size="sm" onClick={() => venues.append({ kind: "otro", name: "", address: "", mapsUrl: "", time: "", notes: "" })}>
                  {t.addVenue}
                </Button>
              )}
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t.dressCode} htmlFor="dress">
                <Input id="dress" {...register("dressCode")} placeholder="Formal" />
              </Field>
              <Field label={t.contactPhone} htmlFor="cphone">
                <Input id="cphone" type="tel" {...register("coupleContactPhone")} />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <fieldset>
              <legend className="mb-3 text-sm font-medium">{t.plan}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {catalog.plans.map((p) => (
                  <label key={p.code} className={cn("cursor-pointer rounded-xl border p-4", planCode === p.code && "border-primary bg-accent")}>
                    <input type="radio" value={p.code} {...register("planCode")} className="sr-only" />
                    <span className="block font-medium">{p.name}</span>
                    <span className="nums font-heading text-3xl font-medium">US${p.price_usd}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-3 text-sm font-medium">{t.addons}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {catalog.addons.map((a) => (
                  <label key={a.code} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
                    <input type="checkbox" value={a.code} {...register("addonCodes")} />
                    <span className="flex-1">{a.name}</span>
                    <span className="tabular-nums">US${a.price_usd}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={(languages ?? []).includes("en")}
                onChange={(e) => setValue("languages", e.target.checked ? ["es", "en"] : ["es"])}
              />
              {t.secondLanguage}
            </label>
            <p className="text-lg">
              {t.total}: <strong className="tabular-nums">US${total}</strong>
            </p>
            {isSuperAdmin ? (
              <fieldset className="grid gap-4 rounded-xl border p-4 sm:grid-cols-4">
                <legend className="px-1 text-sm font-medium">{t.payment}</legend>
                <Field label={t.paymentStatus} htmlFor="ps">
                  <select id="ps" className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50" {...register("payment.status")}>
                    {(["pendiente", "parcial", "pagado", "reembolsado"] as const).map((s) => (
                      <option key={s} value={s}>
                        {t.paymentStatuses[s]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t.provider} htmlFor="pp">
                  <select id="pp" className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50" {...register("payment.provider")}>
                    {(["whop", "transferencia", "efectivo", "otro"] as const).map((s) => (
                      <option key={s} value={s}>
                        {t.providers[s]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t.reference} htmlFor="pr">
                  <Input id="pr" {...register("payment.reference")} />
                </Field>
                <Field label={t.amount} htmlFor="pa">
                  <Input id="pa" type="number" step="0.01" {...register("payment.amountUsd", { valueAsNumber: true })} />
                </Field>
              </fieldset>
            ) : (
              <p className="text-sm text-muted-foreground">{t.paymentOnlyAdmin}</p>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <fieldset>
              <legend className="mb-3 text-sm font-medium">{t.template}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {catalog.templates
                  .filter((tp) => tp.event_type === eventType || eventType === "quince")
                  .map((tp) => (
                    <label key={tp.code} className={cn("cursor-pointer rounded-xl border p-4", templateCode === tp.code && "border-primary bg-accent")}>
                      <input
                        type="radio"
                        value={tp.code}
                        {...register("templateCode", { onChange: () => setValue("paletteKey", tp.palettes[0]?.key ?? "") })}
                        className="sr-only"
                      />
                      <span className="font-medium">{tp.name}</span>
                    </label>
                  ))}
              </div>
            </fieldset>
            {template && (
              <fieldset>
                <legend className="mb-3 text-sm font-medium">{t.palette}</legend>
                <div className="flex flex-wrap gap-3">
                  {template.palettes.map((p) => (
                    <label key={p.key} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-3", paletteKey === p.key && "border-primary bg-accent")}>
                      <input type="radio" value={p.key} {...register("paletteKey")} className="sr-only" />
                      <span className="flex">
                        {[p.bg, p.accent, p.ink].map((c) => (
                          <span key={c} className="-ml-1 size-6 rounded-full border first:ml-0" style={{ background: c }} />
                        ))}
                      </span>
                      {p.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="max-w-xs">
              <Field label={t.deadline} error={err("rsvpDeadline")} htmlFor="dl">
                <Input id="dl" type="date" {...register("rsvpDeadline")} />
              </Field>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="max-w-md space-y-4">
            <Field label={t.clientEmails} hint={t.clientEmailsHint} error={err("clientEmails.0") ?? err("clientEmails.1")}>
              <Textarea
                rows={2}
                placeholder={"novia@correo.com\nnovio@correo.com"}
                defaultValue={(getValues("clientEmails") ?? []).join("\n")}
                onChange={(e) =>
                  setValue(
                    "clientEmails",
                    e.target.value
                      .split(/[\s,;]+/)
                      .map((x) => x.trim())
                      .filter(Boolean)
                      .slice(0, 2),
                  )
                }
              />
            </Field>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <h2 className="font-heading text-2xl leading-tight font-medium">{t.summary}</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-muted-foreground">{t.partner1}</dt>
              <dd>{getValues("displayTitle") || [p1, p2].filter(Boolean).join(" & ")}</dd>
              <dt className="text-muted-foreground">{t.date}</dt>
              <dd>
                {getValues("date")} · {getValues("time")} ({getValues("timezone")})
              </dd>
              <dt className="text-muted-foreground">{t.venues}</dt>
              <dd>{(getValues("venues") ?? []).map((v) => v.name).join(" · ") || "—"}</dd>
              <dt className="text-muted-foreground">{t.plan}</dt>
              <dd>
                {plan?.name} {(addonCodes ?? []).length ? `+ ${(addonCodes ?? []).length}` : ""} · US${total}
              </dd>
              <dt className="text-muted-foreground">{t.template}</dt>
              <dd>
                {template?.name} · {template?.palettes.find((p) => p.key === paletteKey)?.name}
              </dd>
              <dt className="text-muted-foreground">{t.deadline}</dt>
              <dd>{getValues("rsvpDeadline")}</dd>
              <dt className="text-muted-foreground">{t.clientEmails}</dt>
              <dd>{(getValues("clientEmails") ?? []).join(", ") || "—"}</dd>
              <dt className="text-muted-foreground">{t.slug}</dt>
              <dd>{getValues("slug")}</dd>
            </dl>
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          {t.back}
        </Button>
        {step < STEP_FIELDS.length - 1 ? (
          <Button type="button" onClick={next}>
            {t.next}
          </Button>
        ) : (
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? t.creating : t.create}
          </Button>
        )}
      </div>
    </form>
  );
}
