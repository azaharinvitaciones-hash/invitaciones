"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getMessages } from "@/i18n";
import { verifyPinAction } from "./actions";

export function PinForm({ code }: { code: string }) {
  const t = getMessages().checkin;
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="mx-auto flex w-full max-w-xs flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await verifyPinAction(code, pin);
          if (r.ok) router.refresh();
          else setError(r.error === "RATE_LIMITED" ? t.rateLimited : t.wrongPin);
        });
      }}
    >
      <h1 className="text-center text-2xl font-semibold">{t.pinTitle}</h1>
      <p className="text-center text-sm text-neutral-400">{t.pinHint}</p>
      <label className="sr-only" htmlFor="pin">
        {t.pin}
      </label>
      <input
        id="pin"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d*"
        maxLength={8}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        className="h-16 rounded-2xl border border-neutral-700 bg-neutral-900 text-center text-3xl tracking-[0.5em] text-white"
        autoFocus
      />
      {error && (
        <p role="alert" className="text-center text-red-400">
          {error}
        </p>
      )}
      <button type="submit" disabled={pin.length < 4 || pending} className="h-14 rounded-2xl bg-white text-lg font-semibold text-black disabled:opacity-40">
        {t.enter}
      </button>
    </form>
  );
}
