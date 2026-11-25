"use client";

import { useState } from "react";
import { useInvT } from "./lang";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const t = useInvT().gifts;
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* sin permiso de portapapeles: el dato sigue visible */
        }
      }}
      className="min-h-11 rounded-full border border-inv-ink/20 px-4 text-sm"
      aria-label={`${t.copy} ${label}`}
    >
      <span aria-live="polite">{copied ? t.copied : t.copy}</span>
    </button>
  );
}
