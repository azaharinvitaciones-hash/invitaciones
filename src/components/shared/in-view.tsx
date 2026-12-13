"use client";

import { useEffect, useRef, useState, type ComponentPropsWithoutRef, type ElementType } from "react";

/**
 * wait: fuera de pantalla, esperando para animar · in: entró después de esperar (anima)
 * shown: ya estaba en pantalla al hidratar (p. ej. al llegar con /#paquetes): se queda quieto, sin repetir la entrada.
 */
type State = "wait" | "in" | "shown" | undefined;

/** Observa un elemento una sola vez. Sin JS no hay atributo y todo queda visible. */
export function useInView<T extends Element>(margin = "0px 0px -15% 0px") {
  const ref = useRef<T>(null);
  const [state, setState] = useState<State>(undefined);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          // Solo anima lo que pasó por "wait": lo visible desde el principio no se esconde para volver a entrar.
          setState((s) => (s === "wait" ? "in" : "shown"));
          io.disconnect();
        } else {
          setState((s) => s ?? "wait");
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, state] as const;
}

/**
 * Contenedor que pone `data-inview="wait" | "in"` para que el CSS anime a sus hijos
 * (.lp-chat, .lp-step, .lp-bar, .lp-rule, .inv-orn) cuando entra en pantalla.
 */
export function InView<T extends ElementType = "div">({
  as,
  margin,
  ...rest
}: { as?: T; margin?: string } & Omit<ComponentPropsWithoutRef<T>, "as">) {
  const [ref, state] = useInView<HTMLElement>(margin);
  const Tag = (as ?? "div") as ElementType;
  return <Tag ref={ref} data-inview={state} {...rest} />;
}
