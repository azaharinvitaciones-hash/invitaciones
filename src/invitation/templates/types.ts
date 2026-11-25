import type { ComponentType, ReactNode } from "react";
import type { OpenInvitation, LocalizedContent } from "@/invitation/types";

export type Palette = {
  key: string;
  name: string;
  bg: string;
  paper: string;
  ink: string;
  muted: string; // texto secundario (≥ 4.5:1 sobre bg)
  accent: string; // líneas y adornos
  accentText: string; // acento usado como texto (≥ 3:1 en títulos grandes)
  seal: string;
  sealInk: string;
  env: string;
  envFront: string;
  envFlap: string;
};

export type CoverProps = {
  inv: OpenInvitation;
  content: LocalizedContent;
  greeting: string;
  reserved: string;
};

export type EnvelopeProps = {
  recipient: string;
  monogram: string;
  title: string;
};

export type TemplateDefinition = {
  code: string;
  palettes: Record<string, Palette>;
  defaultPalette: string;
  /** Clases de next/font + mapeo a --inv-font-* */
  fontClassName: string;
  fontVars: { heading: string; script: string; body: string };
  Cover: ComponentType<CoverProps>;
  /** Elemento (client) del sobre: se renderiza en servidor y se anima en el navegador. */
  renderEnvelope: (props: EnvelopeProps) => ReactNode;
  Ornament: ComponentType<{ className?: string }>;
  SectionHeading: ComponentType<{ children: ReactNode; id?: string; kicker?: string }>;
  /** Decoración de fondo opcional (p. ej. ramas botánicas) */
  Backdrop?: ComponentType;
};

export function paletteStyle(p: Palette, fonts: TemplateDefinition["fontVars"]): Record<string, string> {
  return {
    "--inv-bg": p.bg,
    "--inv-paper": p.paper,
    "--inv-ink": p.ink,
    "--inv-muted": p.muted,
    "--inv-accent": p.accent,
    "--inv-accent-text": p.accentText,
    "--inv-seal": p.seal,
    "--inv-seal-ink": p.sealInk,
    "--inv-env": p.env,
    "--inv-env-front": p.envFront,
    "--inv-env-flap": p.envFlap,
    "--inv-font-heading": fonts.heading,
    "--inv-font-script": fonts.script,
    "--inv-font-body": fonts.body,
  };
}
