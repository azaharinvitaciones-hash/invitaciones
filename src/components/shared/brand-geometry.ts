/**
 * Geometría de los elementos gráficos de Azahar (manual de marca, sección 10).
 * Funciones puras: las usan los componentes SVG de la web y las imágenes generadas (ícono, Open Graph).
 */

export const AZAHAR = {
  bosque: "#2F3A2A",
  salvia: "#5E6F55",
  oro: "#B08D4A",
  champana: "#E8DBBB",
  crema: "#F7F2EA",
  marfil: "#FBF8F2",
} as const;

const r2 = (n: number) => Math.round(n * 100) / 100;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Pétalo de la flor de azahar: angosto en el centro, redondo en la punta. Apunta hacia arriba. */
const PETAL = "M0,-2.6 C-4.6,-4.4 -7.4,-11.6 -4.1,-15.4 C-2.2,-17.4 2.2,-17.4 4.1,-15.4 C7.4,-11.6 4.6,-4.4 0,-2.6Z";

/** Flor de cinco pétalos centrada en (0,0), radio exterior ≈ 17. */
export const FLOWER_PETALS = [0, 72, 144, 216, 288].map((a) => ({ d: PETAL, rotate: a }));

/** Hoja de laurel: dos curvas cuadráticas entre base y punta. */
function leaf(bx: number, by: number, angleDeg: number, length: number, width: number) {
  const ux = Math.cos(rad(angleDeg));
  const uy = Math.sin(rad(angleDeg));
  const nx = -uy;
  const ny = ux;
  const tx = bx + ux * length;
  const ty = by + uy * length;
  const cx = bx + (ux * length) / 2;
  const cy = by + (uy * length) / 2;
  return `M${r2(bx)},${r2(by)} Q${r2(cx + nx * width)},${r2(cy + ny * width)} ${r2(tx)},${r2(ty)} Q${r2(cx - nx * width)},${r2(cy - ny * width)} ${r2(bx)},${r2(by)}Z`;
}

/**
 * Rama izquierda del laurel sobre un círculo (cx, cy, r), de abajo hacia arriba.
 * Devuelve el tallo (trazo) y las hojas (relleno). La rama derecha es su espejo.
 */
export function laurelBranch({ cx = 60, cy = 60, r = 40, from = 104, to = 232, leaves = 8, size = 1 } = {}) {
  const at = (deg: number) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))] as const;
  const [sx, sy] = at(from);
  const [ex, ey] = at(to);
  const stem = `M${r2(sx)},${r2(sy)} A${r} ${r} 0 0 1 ${r2(ex)},${r2(ey)}`;
  const parts: string[] = [];
  const step = (to - from) / leaves;
  for (let i = 0; i < leaves; i++) {
    const deg = from + step * (i + 0.6);
    const [px, py] = at(deg);
    // Dirección de crecimiento (tangente en el sentido de la rama), y las hojas abiertas a ±38°.
    const tangent = deg + 90;
    const grow = 1 - i * 0.035;
    parts.push(leaf(px, py, tangent - 38, 10.5 * size * grow, 2.7 * size * grow));
    parts.push(leaf(px, py, tangent + 34, 9.5 * size * grow, 2.5 * size * grow));
  }
  // Hoja terminal en la punta.
  parts.push(leaf(ex, ey, to + 90, 9 * size, 2.4 * size));
  return { stem, leaves: parts.join(" ") };
}

/** SVG completo del sello (laurel + anillo) sin la letra: para imágenes generadas. */
export function sealSvg({ ring = true, color: c = AZAHAR.oro, background }: { ring?: boolean; color?: string; background?: string } = {}) {
  const b = laurelBranch();
  const branch = `<path d="${b.stem}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/><path d="${b.leaves}" fill="${c}"/>`;
  const flower = FLOWER_PETALS.map((p) => `<path d="${p.d}" transform="rotate(${p.rotate})" fill="none" stroke="${c}" stroke-width="1.6"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${
    background ? `<circle cx="60" cy="60" r="59" fill="${background}"/>` : ""
  }${ring ? `<circle cx="60" cy="60" r="56.5" fill="none" stroke="${c}" stroke-width="1"/><circle cx="60" cy="60" r="53.5" fill="none" stroke="${c}" stroke-width="0.5" opacity="0.6"/>` : ""}${branch}<g transform="translate(120 0) scale(-1 1)">${branch}</g><g transform="translate(60 103.5) scale(0.2)"><circle r="2.8" fill="${c}"/>${flower}</g></svg>`;
}

/** Patrón de flores sueltas (manual: «El patrón»). Mosaico de 112 px con flores y puntos alternados. */
export function patternSvg(color: string, opacity = 1) {
  const flower = (x: number, y: number) =>
    `<g transform="translate(${x} ${y}) scale(0.42)" opacity="${opacity}">${FLOWER_PETALS.map(
      (p) => `<path d="${p.d}" transform="rotate(${p.rotate})" fill="none" stroke="${color}" stroke-width="2.2"/>`,
    ).join("")}<circle r="2.6" fill="${color}"/></g>`;
  const dot = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="1.3" fill="${color}" opacity="${opacity}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112">${flower(28, 28)}${flower(84, 84)}${dot(84, 28)}${dot(28, 84)}</svg>`;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
