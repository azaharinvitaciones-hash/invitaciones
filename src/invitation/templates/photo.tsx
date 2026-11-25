import Image from "next/image";
import type { CSSProperties } from "react";

/**
 * Piezas compartidas de las portadas con foto.
 * Las animaciones (`inv-kenburns`, `inv-rise`, …) están en globals.css y arrancan cuando la
 * invitación se abre (clase `inv-opened` que pone <Experience>), no detrás del sobre.
 */

/** Foto a sangre que llena su contenedor (relative) con un zoom lento tipo Ken Burns. */
export function HeroImage({ src, className, imgClassName }: { src: string; className?: string; imgClassName?: string }) {
  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden ${className ?? ""}`}>
      <Image
        src={src}
        alt=""
        fill
        loading="eager"
        fetchPriority="high"
        sizes="(max-width: 768px) 100vw, 1200px"
        className={`inv-kenburns object-cover ${imgClassName ?? ""}`}
      />
    </div>
  );
}

/** Props para que un elemento entre con fade + subida, escalonado por índice. */
export function rise(i: number, className = ""): { className: string; style: CSSProperties } {
  return { className: `inv-rise ${className}`, style: { animationDelay: `${0.5 + i * 0.16}s` } };
}

/** Indicador "desliza" al pie de una portada a pantalla completa. */
export function ScrollCue({ className }: { className?: string }) {
  return (
    <span aria-hidden className={`inv-bob pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 ${className ?? ""}`}>
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
  );
}

/** Capa de estrellas titilantes (Noche Dorada). */
export function Twinkles({ count = 28 }: { count?: number }) {
  // Posiciones fijas (deterministas) para que servidor y cliente coincidan.
  const stars = Array.from({ length: count }, (_, i) => {
    const x = (i * 37.3 + 11) % 100;
    const y = (i * 61.7 + 7) % 100;
    const s = 1 + ((i * 13) % 3);
    return { x, y, s, d: (i % 7) * 0.45 };
  });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {stars.map((st, i) => (
        <span
          key={i}
          className="inv-twinkle absolute rounded-full bg-inv-accent"
          style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.s, height: st.s, animationDelay: `${st.d}s`, boxShadow: "0 0 6px var(--inv-accent)" }}
        />
      ))}
    </div>
  );
}
