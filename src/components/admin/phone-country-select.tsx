"use client";

import type { ComponentProps } from "react";
import { getCountries, getCountryCallingCode } from "libphonenumber-js/min";
import { cn } from "@/lib/utils";

const names = new Intl.DisplayNames(["es"], { type: "region" });
const OPTIONS = getCountries()
  .map((code) => ({ code, label: `${names.of(code) ?? code} (+${getCountryCallingCode(code)})` }))
  .sort((a, b) => a.label.localeCompare(b.label, "es"));

/** País de los teléfonos escritos sin prefijo internacional. Los que empiezan con + conservan el suyo. */
export function PhoneCountrySelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={cn(
        "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {OPTIONS.map((o) => (
        <option key={o.code} value={o.code}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
