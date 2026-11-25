"use client";

import { m } from "framer-motion";
import { useState, type ReactNode } from "react";

/**
 * Entrada al aparecer en pantalla (con prefers-reduced-motion queda solo el fundido).
 * Además marca `data-inview` para que el ornamento del título (.inv-orn) se dibuje desde el centro.
 */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const [inView, setInView] = useState(false);
  return (
    <m.div
      className={className}
      data-inview={inView ? "in" : "wait"}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      onViewportEnter={() => setInView(true)}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </m.div>
  );
}
