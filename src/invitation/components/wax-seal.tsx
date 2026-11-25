/** Sello de cera en SVG: borde irregular, relieve y monograma. */
function blobPath(cx: number, cy: number, r: number, wobble: number, points: number): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r + Math.sin(i * 2.7) * wobble + Math.cos(i * 1.3) * wobble * 0.6;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const d = pts.map((p, i) => {
    const next = pts[(i + 1) % pts.length]!;
    const mx = (p[0] + next[0]) / 2;
    const my = (p[1] + next[1]) / 2;
    return `${i === 0 ? `M${mx.toFixed(2)},${my.toFixed(2)}` : ""}Q${next[0].toFixed(2)},${next[1].toFixed(2)} ${((next[0] + pts[(i + 2) % pts.length]![0]) / 2).toFixed(2)},${((next[1] + pts[(i + 2) % pts.length]![1]) / 2).toFixed(2)}`;
  });
  return d.join(" ") + "Z";
}

const OUTER = blobPath(50, 50, 44, 2.2, 18);

export function WaxSeal({ monogram, className }: { monogram: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id="wax" cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="45%" stopColor="white" stopOpacity="0" />
          <stop offset="100%" stopColor="black" stopOpacity="0.35" />
        </radialGradient>
      </defs>
      <path d={OUTER} fill="var(--inv-seal)" />
      <path d={OUTER} fill="url(#wax)" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="var(--inv-seal-ink)" strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="27.5" fill="none" stroke="black" strokeOpacity="0.18" strokeWidth="0.8" />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="var(--inv-seal-ink)"
        fillOpacity="0.9"
        style={{ fontFamily: "var(--inv-font-script)", fontSize: monogram.length > 5 ? 17 : 22 }}
      >
        {monogram}
      </text>
    </svg>
  );
}
