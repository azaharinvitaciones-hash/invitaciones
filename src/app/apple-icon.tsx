import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/og/fonts";
import { SealImage } from "@/lib/og/seal";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono para la pantalla de inicio del celular: el sello sobre crema. */
export default async function AppleIcon() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F2EA" }}>
        <SealImage size={156} />
      </div>
    ),
    { ...size, fonts },
  );
}
