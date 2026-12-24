"use client";

import { useEffect, useState } from "react";
import { PreviewFrame } from "@/components/shared/preview-frame";

/**
 * iframe que se carga cuando el navegador está libre (después del primer render), para que la
 * invitación de muestra no compita con lo que se ve primero en la landing.
 */
export function LazyFrame({ src, title, className, decorative = false }: { src: string; title: string; className?: string; decorative?: boolean }) {
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setReady(true), { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setReady(true), 1200);
    return () => clearTimeout(id);
  }, []);
  return (
    <PreviewFrame
      title={title}
      src={ready ? src : undefined}
      loading="lazy"
      onLoad={() => ready && setLoaded(true)}
      aria-busy={!loaded}
      className={`${className ?? ""} transition-opacity duration-500 ${loaded ? "" : "lp-frame-loading"}`}
      {...(decorative ? { tabIndex: -1, "aria-hidden": true } : {})}
    />
  );
}
