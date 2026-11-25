/** Ramas de eucalipto dibujadas a mano en SVG (sin imágenes). */
const LEAVES: { x: number; y: number; r: number; rot: number; s: number }[] = [
  { x: 40, y: 182, r: 13, rot: -20, s: 1 },
  { x: 64, y: 160, r: 15, rot: 30, s: 1 },
  { x: 58, y: 132, r: 14, rot: -35, s: 0.95 },
  { x: 88, y: 118, r: 16, rot: 25, s: 1 },
  { x: 86, y: 88, r: 14, rot: -30, s: 0.9 },
  { x: 116, y: 76, r: 15, rot: 20, s: 0.95 },
  { x: 118, y: 48, r: 12, rot: -25, s: 0.85 },
  { x: 142, y: 36, r: 11, rot: 15, s: 0.8 },
  { x: 156, y: 16, r: 9, rot: -10, s: 0.7 },
];

export function Sprig({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 200 210" className={className} aria-hidden style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path
        d="M20 205 C 50 170, 70 140, 95 105 S 140 45, 165 8"
        fill="none"
        stroke="var(--inv-accent-text)"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {LEAVES.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.s})`}>
          <ellipse rx={l.r} ry={l.r * 0.82} fill="var(--inv-accent)" fillOpacity={0.32 + (i % 3) * 0.12} />
          <path d={`M${-l.r * 0.7} 0 Q 0 ${-l.r * 0.12} ${l.r * 0.7} 0`} stroke="var(--inv-accent-text)" strokeOpacity="0.35" strokeWidth="0.7" fill="none" />
        </g>
      ))}
    </svg>
  );
}

export function LeafDivider({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 24" className={className} aria-hidden>
      <path d="M0 12h58M102 12h58" stroke="var(--inv-accent)" strokeWidth="0.8" />
      <g transform="translate(80 12)">
        <ellipse cx="-11" cy="-3" rx="9" ry="4.5" transform="rotate(-25 -11 -3)" fill="var(--inv-accent)" fillOpacity="0.55" />
        <ellipse cx="11" cy="-3" rx="9" ry="4.5" transform="rotate(25 11 -3)" fill="var(--inv-accent)" fillOpacity="0.55" />
        <ellipse cx="0" cy="-7" rx="4" ry="8" fill="var(--inv-accent)" fillOpacity="0.75" />
        <path d="M0 10V-2" stroke="var(--inv-accent-text)" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

export function LeafStamp({ className, monogram }: { className?: string; monogram: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <circle cx="50" cy="50" r="46" fill="var(--inv-seal)" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="var(--inv-seal-ink)" strokeOpacity="0.6" strokeDasharray="2 3" />
      <g transform="translate(50 36)">
        <ellipse cx="-7" cy="0" rx="7" ry="3.6" transform="rotate(-30 -7 0)" fill="var(--inv-seal-ink)" fillOpacity="0.8" />
        <ellipse cx="7" cy="0" rx="7" ry="3.6" transform="rotate(30 7 0)" fill="var(--inv-seal-ink)" fillOpacity="0.8" />
      </g>
      <text
        x="50"
        y="62"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="var(--inv-seal-ink)"
        style={{ fontFamily: "var(--inv-font-heading)", fontStyle: "italic", fontSize: monogram.length > 5 ? 15 : 19 }}
      >
        {monogram}
      </text>
    </svg>
  );
}
