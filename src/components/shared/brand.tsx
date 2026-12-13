import Link from "next/link";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { FLOWER_PETALS, laurelBranch } from "./brand-geometry";

/*
 * Identidad Azahar (manual de marca v1.0). Elementos gráficos siempre en oro, trazo fino,
 * uno o dos por pieza. Las versiones de color se eligen según el fondo, nunca al revés.
 */

type Tone = "positive" | "negative" | "gold";

const TONES: Record<Tone, { word: string; script: string; rule: string; descriptor: string }> = {
  // Sobre crema o marfil (versión preferida).
  positive: { word: "text-bosque", script: "text-champana", rule: "text-oro", descriptor: "text-salvia" },
  // Sobre verde bosque o fotos oscuras.
  negative: { word: "text-crema", script: "text-[#46563F]", rule: "text-oro", descriptor: "text-crema/80" },
  // Ocasiones especiales: portadas y empaques.
  gold: { word: "text-[#D9BE86]", script: "text-[#46563F]", rule: "text-oro", descriptor: "text-[#D9BE86]/85" },
};

/** La flor de azahar: cinco pétalos y centro dorado. Hereda el color del texto. */
export function Flower({ className, strokeWidth = 1.8 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="-19 -19 38 38" className={cn("size-4", className)} aria-hidden focusable="false">
      {FLOWER_PETALS.map((p) => (
        <path key={p.rotate} d={p.d} transform={`rotate(${p.rotate})`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
      ))}
      <circle r="2.9" fill="currentColor" />
    </svg>
  );
}

/** El filete: dos líneas finas y la flor al centro. */
export function Filete({ className, flowerClassName }: { className?: string; flowerClassName?: string }) {
  return (
    <span aria-hidden className={cn("flex items-center gap-[0.6em] text-oro", className)}>
      <span className="h-px flex-1 bg-current opacity-80" />
      <Flower className={cn("size-[1.1em] shrink-0", flowerClassName)} />
      <span className="h-px flex-1 bg-current opacity-80" />
    </span>
  );
}

const branch = laurelBranch();

/** El laurel: enmarca iniciales, fechas o el monograma. */
export function Laurel({ className, flower = true }: { className?: string; flower?: boolean }) {
  const half = (
    <>
      <path d={branch.stem} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <path d={branch.leaves} fill="currentColor" />
    </>
  );
  return (
    <svg viewBox="0 0 120 120" className={cn("text-oro", className)} aria-hidden focusable="false">
      {half}
      <g transform="translate(120 0) scale(-1 1)">{half}</g>
      {flower && (
        <g transform="translate(60 103.5) scale(0.2)">
          {FLOWER_PETALS.map((p) => (
            <path key={p.rotate} d={p.d} transform={`rotate(${p.rotate})`} fill="none" stroke="currentColor" strokeWidth="1.8" />
          ))}
          <circle r="2.9" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}

/**
 * La A caligráfica (Pinyon Script) en un SVG recortado a la tinta de la letra: la letra se sale de su
 * caja tipográfica, así que se posiciona y escala por su forma real y nunca queda cortada.
 * `pen` la dibuja con pluma: el contorno se traza y luego se llena de tinta.
 * "load" corre al cargar; "inview" espera a que un <InView> ancestro marque data-inview="in".
 */
export function ScriptA({ className, pen }: { className?: string; pen?: "load" | "inview" }) {
  return (
    <svg aria-hidden focusable="false" viewBox="-3 -72 110 76" className={cn("pointer-events-none overflow-visible select-none", className)}>
      <text
        x="0"
        y="0"
        fontSize="100"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={pen ? 0.7 : 0}
        className={pen === "load" ? "az-pen" : pen === "inview" ? "az-pen-io" : undefined}
        style={{ fontFamily: "var(--font-script)" }}
      >
        A
      </text>
    </svg>
  );
}

/** Monograma: la A caligráfica dentro del laurel. Con `seal`, sobre un disco con doble anillo (foto de perfil, ícono). */
export function Monogram({ className, seal = false, letterClassName }: { className?: string; seal?: boolean; letterClassName?: string }) {
  return (
    // La letra se dimensiona con unidades de contenedor: basta con cambiar el tamaño del monograma.
    <span aria-hidden className={cn("relative inline-grid size-12 place-items-center [container-type:inline-size]", className)}>
      {seal && (
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full text-oro">
          <circle cx="60" cy="60" r="58" className="fill-[#F3EDE2]" />
          <circle cx="60" cy="60" r="57" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="60" cy="60" r="53.5" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
        </svg>
      )}
      <Laurel className={cn("absolute size-full", seal && "scale-[0.86]")} />
      <span
        className={cn("relative -mt-[6cqw] ml-[2cqw] font-script leading-none text-bosque", seal ? "text-[50cqw]" : "text-[58cqw]", letterClassName)}
      >
        A
      </span>
    </span>
  );
}

/**
 * Logo principal: la A caligráfica en champaña abraza el logotipo, el filete con flor y el descriptor.
 * El tamaño se controla con `font-size` (todo está en em): `className="text-5xl"`.
 */
export function Logo({
  tone = "positive",
  className,
  descriptor = true,
  draw = false,
}: {
  tone?: Tone;
  className?: string;
  descriptor?: boolean;
  /** Dibuja la A con pluma cuando el logo entra en pantalla (requiere un <InView> alrededor). */
  draw?: boolean;
}) {
  const t = getMessages().brand;
  const c = TONES[tone];
  return (
    <span role="img" aria-label={`${t.name}, ${t.descriptor.toLowerCase()}`} className={cn("relative inline-flex flex-col items-center leading-none", className)}>
      {/* A de 2.55em: su tinta empieza 0.09em sobre el logotipo y se centra en el 53 % del ancho */}
      <ScriptA pen={draw ? "inview" : undefined} className={cn("absolute top-[-0.09em] left-[calc(53%-1.09em)] w-[2.805em]", c.script)} />
      <span aria-hidden className={cn("relative pl-[0.42em] font-heading font-medium tracking-[0.42em]", c.word)}>
        {t.name.toUpperCase()}
      </span>
      {descriptor && (
        <>
          <Filete className={cn("relative mt-[0.55em] w-[8.5em] text-[0.32em]", c.rule)} />
          <span aria-hidden className={cn("relative mt-[0.85em] pl-[0.55em] font-sans text-[0.15em] font-normal tracking-[0.55em] uppercase", c.descriptor)}>
            {t.descriptor}
          </span>
        </>
      )}
    </span>
  );
}

/** Versión horizontal: monograma + logotipo + descriptor. Encabezados y espacios bajos y anchos. */
export function LogoHorizontal({ tone = "positive", className }: { tone?: Tone; className?: string }) {
  const t = getMessages().brand;
  const c = TONES[tone];
  return (
    <span role="img" aria-label={`${t.name}, ${t.descriptor.toLowerCase()}`} className={cn("inline-flex items-center gap-[0.45em] leading-none", className)}>
      {/* Monograma a 2.4em: a menor tamaño el laurel y la A se empastan en una barra. */}
      <Monogram className="size-[2.4em]" letterClassName={tone === "positive" ? undefined : "text-crema"} />
      <span aria-hidden className="flex flex-col items-start">
        <span className={cn("font-heading text-[1.05em] font-medium tracking-[0.36em]", c.word)}>{t.name.toUpperCase()}</span>
        <span className={cn("mt-[0.5em] font-sans text-[0.32em] tracking-[0.38em] uppercase", c.descriptor)}>{t.descriptor}</span>
      </span>
    </span>
  );
}

/** Marca enlazada para encabezados de la app (panel, admin, login). */
export function BrandMark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 items-center rounded-sm text-[1.35rem]", className)}>
      <LogoHorizontal />
    </Link>
  );
}
