import { Bodoni_Moda, Fraunces, Libre_Caslon_Display, Marcellus } from "next/font/google";

// preload: false → solo se descargan cuando se usa la plantilla (no penalizan a las demás).
export const bodoni = Bodoni_Moda({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--font-bodoni", display: "swap", preload: false });
export const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", display: "swap", preload: false });
export const caslon = Libre_Caslon_Display({ subsets: ["latin"], weight: "400", variable: "--font-caslon", display: "swap", preload: false });
export const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces", display: "swap", preload: false });
