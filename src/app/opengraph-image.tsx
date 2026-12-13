import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/og/fonts";
import { AZAHAR, FLOWER_PETALS, svgDataUri } from "@/components/shared/brand-geometry";
import { getMessages } from "@/i18n";

const brand = getMessages().brand;
export const alt = `${brand.name} · ${brand.descriptor}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const flower = (color: string, scale: number) =>
  `<g transform="scale(${scale})">${FLOWER_PETALS.map((p) => `<path d="${p.d}" transform="rotate(${p.rotate})" fill="none" stroke="${color}" stroke-width="${1.8 / scale}"/>`).join("")}<circle r="2.9" fill="${color}"/></g>`;

/** Fondo verde bosque con el patrón de flores sueltas, muy tenue (manual: «Post de Instagram»). */
const background = svgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><pattern id="f" width="112" height="112" patternUnits="userSpaceOnUse"><g transform="translate(28 28)" opacity="0.2">${flower(AZAHAR.oro, 0.42)}</g><g transform="translate(84 84)" opacity="0.2">${flower(AZAHAR.oro, 0.42)}</g><circle cx="84" cy="28" r="1.3" fill="${AZAHAR.oro}" opacity="0.22"/><circle cx="28" cy="84" r="1.3" fill="${AZAHAR.oro}" opacity="0.22"/></pattern></defs><rect width="1200" height="630" fill="${AZAHAR.bosque}"/><rect width="1200" height="630" fill="url(#f)"/></svg>`,
);
const rule = svgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="40" viewBox="0 0 300 40"><line x1="0" y1="20" x2="128" y2="20" stroke="${AZAHAR.oro}" stroke-width="1.5"/><line x1="172" y1="20" x2="300" y2="20" stroke="${AZAHAR.oro}" stroke-width="1.5"/><g transform="translate(150 20)">${flower(AZAHAR.oro, 0.95)}</g></svg>`,
);

/** Vista previa al compartir la página (WhatsApp, Instagram): logo principal en negativo y la frase de marca. */
export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
        <img src={background} width={1200} height={630} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", height: 170 }}>
          <div style={{ position: "absolute", top: -95, left: 300, fontFamily: "Pinyon", fontSize: 330, lineHeight: 1, color: "#46563F", display: "flex" }}>A</div>
          <div style={{ fontFamily: "Cormorant", fontSize: 128, letterSpacing: 52, paddingLeft: 52, color: AZAHAR.crema, display: "flex" }}>
            {brand.name.toUpperCase()}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
        <img src={rule} width={300} height={40} alt="" style={{ marginTop: 18, position: "relative" }} />
        <div style={{ marginTop: 22, fontFamily: "Cormorant", fontSize: 26, letterSpacing: 13, paddingLeft: 13, color: AZAHAR.crema, opacity: 0.85, textTransform: "uppercase", display: "flex" }}>
          {brand.descriptor}
        </div>
        <div style={{ marginTop: 54, fontFamily: "Cormorant", fontStyle: "italic", fontSize: 44, color: AZAHAR.champana, display: "flex" }}>{brand.phrase}</div>
      </div>
    ),
    { ...size, fonts },
  );
}
