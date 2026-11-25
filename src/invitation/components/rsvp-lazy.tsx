"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { useExperience } from "./experience";

/** El formulario (y react-hook-form) se descarga recién al abrir el sobre: no pesa en la carga inicial. */
const RsvpSection = dynamic(() => import("./rsvp").then((m) => m.RsvpSection), {
  ssr: false,
  loading: () => <div className="min-h-64" aria-busy="true" />,
});

export function LazyRsvp(props: ComponentProps<typeof RsvpSection>) {
  const { opened } = useExperience();
  if (!opened) return <div className="min-h-64" />;
  return <RsvpSection {...props} />;
}
