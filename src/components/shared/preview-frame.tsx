"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";

/**
 * iframe con una invitación dentro. Con Cache Components, Next no desmonta la página al navegar:
 * la oculta (Activity) y el iframe seguiría sonando. Al ocultarse se pausa la música.
 */
export function PreviewFrame({ title, ...props }: ComponentProps<"iframe"> & { title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useLayoutEffect(() => {
    const frame = ref.current;
    return () => {
      // Siempre es una ruta propia (mismo origen); si no lo fuera, contentDocument es null.
      frame?.contentDocument?.querySelectorAll("audio").forEach((audio) => audio.pause());
    };
  }, []);
  return <iframe {...props} ref={ref} title={title} />;
}
