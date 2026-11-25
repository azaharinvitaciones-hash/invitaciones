"use client";

import { useSyncExternalStore } from "react";
import { countdownParts } from "@/invitation/format";
import { useInvT } from "./lang";

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}
const nowSeconds = () => Math.floor(Date.now() / 1000);
const serverSnapshot = () => null;

export function Countdown({ target }: { target: string }) {
  const t = useInvT().countdown;
  const now = useSyncExternalStore(subscribe, nowSeconds, serverSnapshot);
  const parts = now === null ? null : countdownParts(target, now * 1000);

  if (parts?.done) return <p className="font-inv-heading text-3xl">{t.done}</p>;

  const items = [
    { value: parts?.days, label: t.days },
    { value: parts?.hours, label: t.hours },
    { value: parts?.minutes, label: t.minutes },
    { value: parts?.seconds, label: t.seconds },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4" role="timer" aria-live="off">
      {items.map((item) => (
        <div
          key={item.label}
          className="relative flex flex-col items-center overflow-hidden rounded-2xl border border-inv-accent/40 bg-inv-paper/80 px-1 py-5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.5)] backdrop-blur-sm"
        >
          <span aria-hidden className="absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-inv-accent to-transparent" />
          <span className="inv-nums font-inv-heading text-4xl text-inv-accent-text sm:text-5xl">
            {item.value === undefined ? (
              "–"
            ) : (
              <span key={item.value} className="inv-tick">
                {String(item.value).padStart(2, "0")}
              </span>
            )}
          </span>
          <span className="mt-1 text-[0.7rem] tracking-[0.25em] text-inv-muted uppercase">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
