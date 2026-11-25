"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { m, AnimatePresence } from "framer-motion";
import { formatShortDate } from "@/invitation/format";
import type { OpenInvitation, RsvpErrorCode } from "@/invitation/types";
import { submitRsvpAction } from "@/app/i/[token]/actions";
import { cn } from "@/lib/utils";
import { useInvLang, useInvT } from "./lang";


/**
 * Validación del formulario sin Zod (para no cargarlo en el celular del invitado).
 * El servidor (Zod) y la base (submit_rsvp) vuelven a validar todo.
 */
type FormValues = {
  attending: boolean | null;
  people: { id?: string; full_name: string; menu_choice?: string; allergies?: string }[];
  message?: string;
};

function defaultsFrom(inv: OpenInvitation): FormValues {
  const { rsvp, group } = inv;
  const named = group.guests.filter((g) => g.full_name);
  const attendingGuests = group.guests.filter((g) => g.attending);
  const base = rsvp.status === "confirmado" ? attendingGuests : named.slice(0, group.seats_allocated);
  const people = (base.length ? base : [{ id: undefined, full_name: "", menu_choice: null, allergies: null }]).map((g) => ({
    id: g.id,
    full_name: g.full_name ?? "",
    menu_choice: g.menu_choice ?? "",
    allergies: g.allergies ?? "",
  }));
  return {
    attending: rsvp.status === "confirmado" ? true : rsvp.status === "rechazado" ? false : null,
    people,
    message: rsvp.message_to_couple ?? "",
  };
}

export function RsvpSection({
  token,
  initial,
  menuOptions,
}: {
  token: string;
  initial: OpenInvitation;
  menuOptions: string[];
}) {
  const t = useInvT().rsvp;
  const lang = useInvLang();
  const [inv, setInv] = useState(initial);
  const [mode, setMode] = useState<"form" | "summary">(
    initial.rsvp.status !== "pendiente" || !initial.rsvp.can_edit ? "summary" : "form",
  );
  const [justSubmitted, setJustSubmitted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const deadline = formatShortDate(inv.wedding.rsvp_deadline, inv.wedding.timezone, lang);

  return (
    <div ref={ref} className="mx-auto w-full max-w-md scroll-mt-8">
      <AnimatePresence mode="wait" initial={false}>
        {mode === "form" ? (
          <m.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="mb-8 text-center text-inv-muted">{t.deadline(deadline)}</p>
            <RsvpForm
              token={token}
              inv={inv}
              menuOptions={inv.wedding.features.menu_allergies ? menuOptions : []}
              onSaved={(next) => {
                setInv(next);
                setMode("summary");
                setJustSubmitted(true);
                ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          </m.div>
        ) : (
          <m.div key="summary" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <RsvpSummary
              token={token}
              inv={inv}
              justSubmitted={justSubmitted}
              deadline={deadline}
              onEdit={() => {
                setJustSubmitted(false);
                setMode("form");
              }}
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RsvpForm({
  token,
  inv,
  menuOptions,
  onSaved,
}: {
  token: string;
  inv: OpenInvitation;
  menuOptions: string[];
  onSaved: (inv: OpenInvitation) => void;
}) {
  const t = useInvT().rsvp;
  const seats = inv.group.seats_allocated;
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<RsvpErrorCode | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: defaultsFrom(inv) });
  const { fields, append, remove } = useFieldArray({ control, name: "people" });
  const attending = useWatch({ control, name: "attending" });

  const onSubmit = (values: FormValues) => {
    setServerError(null);
    const payload = {
      attending: Boolean(values.attending),
      people: values.attending
        ? values.people.map((p) => ({
            ...(p.id ? { id: p.id } : {}),
            full_name: p.full_name.trim(),
            ...(p.menu_choice ? { menu_choice: p.menu_choice } : {}),
            ...(p.allergies ? { allergies: p.allergies } : {}),
          }))
        : [],
      message: values.message?.trim() || undefined,
    };
    startTransition(async () => {
      // Muestra de la landing: se simula la respuesta en el navegador, no se envía nada.
      if (token === "muestra") {
        await new Promise((r) => setTimeout(r, 500));
        onSaved({
          ...inv,
          rsvp: { ...inv.rsvp, status: payload.attending ? "confirmado" : "rechazado", attending_count: payload.people.length, message_to_couple: payload.message ?? null, responded_at: new Date().toISOString() },
          group: {
            ...inv.group,
            guests: payload.people.map((p, i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, full_name: p.full_name, is_child: false, attending: true, menu_choice: p.menu_choice ?? null, allergies: p.allergies ?? null })),
          },
        });
        return;
      }
      const result = await submitRsvpAction(token, payload);
      if (result.ok && !result.invitation.closed) onSaved(result.invitation);
      else setServerError(result.ok ? "RSVP_CLOSED" : result.code);
    });
  };

  const choice = (value: boolean, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={attending === value}
      onClick={() => setValue("attending", value, { shouldValidate: false })}
      className={cn(
        "min-h-14 flex-1 rounded-full border px-5 text-base transition-colors",
        attending === value
          ? "border-inv-ink bg-inv-ink text-inv-paper"
          : "border-inv-ink/25 bg-inv-paper/60 text-inv-ink hover:border-inv-ink/60",
      )}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      <div role="radiogroup" aria-label={t.title} className="flex flex-col gap-3 sm:flex-row">
        {choice(true, t.yes(seats))}
        {choice(false, t.no(seats))}
      </div>

      {attending && (
        <m.fieldset initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-6">
          {seats > 1 && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-inv-ink/15 bg-inv-paper/70 p-4">
              <div>
                <legend className="font-medium">{t.howMany}</legend>
                <p className="text-sm text-inv-muted">{t.maxSeats(seats)}</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={t.decrease}
                  disabled={fields.length <= 1}
                  onClick={() => remove(fields.length - 1)}
                  className="grid size-11 place-items-center rounded-full border border-inv-ink/25 text-xl disabled:opacity-30"
                >
                  −
                </button>
                <output aria-live="polite" className="w-6 text-center font-inv-heading text-3xl tabular-nums">
                  {fields.length}
                </output>
                <button
                  type="button"
                  aria-label={t.increase}
                  disabled={fields.length >= seats}
                  onClick={() => append({ full_name: "", menu_choice: "", allergies: "" })}
                  className="grid size-11 place-items-center rounded-full border border-inv-ink/25 text-xl disabled:opacity-30"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <ol className="space-y-5">
            {fields.map((field, i) => {
              const err = errors.people?.[i]?.full_name?.message;
              const nameId = `p-${field.id}-name`;
              return (
                <li key={field.id} className="space-y-3 rounded-2xl border border-inv-ink/10 bg-inv-paper/70 p-4">
                  <p className="text-xs tracking-[0.2em] text-inv-muted uppercase">{t.person(i + 1)}</p>
                  <div className="space-y-1">
                    <label htmlFor={nameId} className="text-sm font-medium">
                      {t.fullName}
                    </label>
                    <input
                      id={nameId}
                      autoComplete={i === 0 ? "name" : "off"}
                      {...register(`people.${i}.full_name`, {
                        validate: (v) => (!attending || v.trim().length > 0 ? true : t.required),
                        maxLength: 120,
                      })}
                      aria-invalid={Boolean(err)}
                      aria-describedby={err ? `${nameId}-err` : undefined}
                      className="h-12 w-full rounded-xl border border-inv-ink/20 bg-white/80 px-4 text-base outline-none focus:border-inv-ink"
                    />
                    {err && (
                      <p id={`${nameId}-err`} className="text-sm text-[#9b2c2c]">
                        {err}
                      </p>
                    )}
                  </div>
                  {menuOptions.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor={`p-${field.id}-menu`} className="text-sm font-medium">
                          {t.menu}
                        </label>
                        <select
                          id={`p-${field.id}-menu`}
                          {...register(`people.${i}.menu_choice`)}
                          className="h-12 w-full rounded-xl border border-inv-ink/20 bg-white/80 px-3 text-base"
                        >
                          <option value="">{t.menuPlaceholder}</option>
                          {menuOptions.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`p-${field.id}-allergies`} className="text-sm font-medium">
                          {t.allergies}
                        </label>
                        <input
                          id={`p-${field.id}-allergies`}
                          placeholder={t.allergiesPlaceholder}
                          {...register(`people.${i}.allergies`)}
                          className="h-12 w-full rounded-xl border border-inv-ink/20 bg-white/80 px-4 text-base"
                        />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </m.fieldset>
      )}

      {attending !== null && (
        <div className="space-y-1">
          <label htmlFor="rsvp-message" className="text-sm font-medium">
            {inv.wedding.event_type === "quince" ? t.messageQuince : t.message}
          </label>
          <textarea
            id="rsvp-message"
            rows={3}
            maxLength={1000}
            placeholder={t.messagePlaceholder}
            {...register("message")}
            className="w-full rounded-xl border border-inv-ink/20 bg-white/80 p-4 text-base"
          />
        </div>
      )}

      {serverError && (
        <p role="alert" className="rounded-xl bg-[#9b2c2c]/10 p-4 text-sm">
          {t.errors[serverError]}
        </p>
      )}

      <button
        type="submit"
        disabled={attending === null || pending}
        className="min-h-14 w-full rounded-full bg-inv-ink px-6 text-base tracking-wide text-inv-paper transition-opacity disabled:opacity-40"
      >
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}

function RsvpSummary({
  token,
  inv,
  justSubmitted,
  deadline,
  onEdit,
}: {
  token: string;
  inv: OpenInvitation;
  justSubmitted: boolean;
  deadline: string;
  onEdit: () => void;
}) {
  const all = useInvT();
  const t = all.rsvp;
  const pt = all.pass;
  const { rsvp } = inv;
  const attendees = inv.group.guests.filter((g) => g.attending);
  const confirmed = rsvp.status === "confirmado";
  const pendingAndClosed = rsvp.status === "pendiente" && !rsvp.can_edit;

  const title = justSubmitted ? (confirmed ? t.thanksYes : t.thanksNo) : t.yourAnswer;
  const body = justSubmitted ? (confirmed ? t.thanksYesBody(rsvp.attending_count) : t.thanksNoBody) : null;
  const phone = inv.wedding.couple_contact_phone?.replace(/[^\d]/g, "");

  return (
    <div className="space-y-6 text-center" role="status" aria-live="polite">
      {!pendingAndClosed && (
        <>
          <h3 className="font-inv-heading text-3xl">{title}</h3>
          {body && <p className="text-inv-muted">{body}</p>}
          <div className="rounded-2xl border border-inv-ink/15 bg-inv-paper/70 p-5 text-left">
            <p className="font-medium">{confirmed ? t.attending(rsvp.attending_count) : t.notAttending}</p>
            {confirmed && (
              <ul className="mt-3 space-y-1 text-inv-muted">
                {attendees.map((g) => (
                  <li key={g.id}>
                    {g.full_name}
                    {g.menu_choice ? ` · ${g.menu_choice}` : ""}
                    {g.allergies ? ` · ${g.allergies}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {rsvp.message_to_couple && (
              <p className="mt-4 border-t border-inv-ink/10 pt-4 italic">“{rsvp.message_to_couple}”</p>
            )}
          </div>
        </>
      )}

      {confirmed && inv.pass_code && (
        <Link
          href={`/i/${token}/pase`}
          className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-inv-ink px-6 text-inv-paper"
        >
          {pt.view}
        </Link>
      )}

      {rsvp.can_edit ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={onEdit}
            className="min-h-12 w-full rounded-full border border-inv-ink/25 px-6 hover:border-inv-ink/60"
          >
            {t.edit}
          </button>
          <p className="text-sm text-inv-muted">{t.editUntil(deadline)}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-inv-muted">{t.closed}</p>
          {phone && (
            <a
              href={`https://wa.me/${phone}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-inv-ink/25 px-6"
            >
              {t.contactCouple}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
