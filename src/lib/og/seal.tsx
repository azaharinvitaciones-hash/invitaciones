import "server-only";
import { AZAHAR, sealSvg, svgDataUri } from "@/components/shared/brand-geometry";

/** Sello de Azahar (manual: «Sello» e «Ícono de la web y apps») para ImageResponse: disco crema, laurel y A caligráfica. */
export function SealImage({ size }: { size: number }) {
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
      <img src={svgDataUri(sealSvg({ background: "#F3EDE2" }))} width={size} height={size} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
      <div
        style={{
          fontFamily: "Pinyon",
          fontSize: size * 0.5,
          lineHeight: 1,
          color: AZAHAR.bosque,
          marginTop: -size * 0.06,
          marginLeft: size * 0.02,
          display: "flex",
        }}
      >
        A
      </div>
    </div>
  );
}
