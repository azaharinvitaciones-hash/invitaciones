import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/og/fonts";
import { SealImage } from "@/lib/og/seal";

export const size = { width: 96, height: 96 };
export const contentType = "image/png";

/** Ícono de la web: el sello de Azahar (manual, «Papelería»). */
export default async function Icon() {
  const fonts = await ogFonts();
  return new ImageResponse(<SealImage size={96} />, { ...size, fonts });
}
