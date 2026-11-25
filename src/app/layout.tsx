import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { getMessages } from "@/i18n";
import "./globals.css";

// Solo se precarga la tipografía del LCP de cada pantalla; el resto entra con "swap" sin bloquear.
const sans = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap", preload: false });
const serif = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

const t = getMessages();

export const metadata: Metadata = {
  title: { default: t.brand.name, template: `%s · ${t.brand.name}` },
  description: t.brand.tagline,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F7F2EA",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      {/* Extensiones (p. ej. ColorZilla) agregan atributos a <body> antes de hidratar. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
