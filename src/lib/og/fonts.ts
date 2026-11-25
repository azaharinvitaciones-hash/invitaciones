import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Fuentes para imágenes generadas (Open Graph y pase). Satori acepta .woff, no .woff2. */
const dir = join(process.cwd(), "assets", "fonts");

let cache: Promise<{ name: string; data: Buffer; style: "normal" | "italic"; weight: 400 | 500 }[]> | undefined;

export function ogFonts() {
  cache ??= Promise.all([
    readFile(join(dir, "cormorant-garamond-latin-500-normal.woff")).then((data) => ({ name: "Cormorant", data, style: "normal" as const, weight: 500 as const })),
    readFile(join(dir, "cormorant-garamond-latin-500-italic.woff")).then((data) => ({ name: "Cormorant", data, style: "italic" as const, weight: 500 as const })),
    readFile(join(dir, "pinyon-script-latin-400-normal.woff")).then((data) => ({ name: "Pinyon", data, style: "normal" as const, weight: 400 as const })),
    readFile(join(dir, "playfair-display-latin-400-italic.woff")).then((data) => ({ name: "Playfair", data, style: "italic" as const, weight: 400 as const })),
  ]);
  return cache;
}
