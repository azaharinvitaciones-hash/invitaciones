/**
 * Une migraciones + seed en un solo archivo para pegar en el SQL Editor de Supabase.
 *   npm run db:bundle  →  supabase/setup_completo.sql   (con bodas de prueba: desarrollo)
 *                      →  supabase/setup_produccion.sql (solo catálogo: proyecto real)
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const dir = join(root, "supabase", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const seed = readFileSync(join(root, "supabase", "seed.sql"), "utf8");

// En producción se quita la sección "Bodas de prueba" del seed (de su encabezado hasta las respuestas rápidas).
const DEMO_START = "-- =============================================================================\n-- Bodas de prueba";
const DEMO_END = "-- ---------------------------------------------------------------------------\n-- Respuestas rápidas";
const seedNorm = seed.replace(/\r\n/g, "\n");
const a = seedNorm.indexOf(DEMO_START);
const b = seedNorm.indexOf(DEMO_END);
if (a < 0 || b < a) throw new Error("seed.sql: no encontré la sección de bodas de prueba (revisa los encabezados)");
const catalog = seedNorm.slice(0, a) + seedNorm.slice(b);

function bundle(title: string, seedLabel: string, seedSql: string, out: string) {
  const parts = [
    "-- =============================================================================",
    `-- ${title} · generado por \`npm run db:bundle\`. No editar a mano.`,
    `-- Incluye: ${files.join(", ")} y ${seedLabel}`,
    "-- Ejecutar UNA vez en un proyecto vacío (SQL Editor → New query → Run).",
    "-- =============================================================================",
    "",
  ];
  for (const f of files) parts.push(`-- >>> ${f}`, readFileSync(join(dir, f), "utf8"), "");
  parts.push(`-- >>> ${seedLabel}`, seedSql);
  const path = join(root, "supabase", out);
  writeFileSync(path, parts.join("\n"));
  console.log(`Escrito ${path}`);
}

bundle("SETUP COMPLETO", "seed.sql", seed, "setup_completo.sql");
bundle("SETUP PRODUCCIÓN (sin bodas de prueba)", "seed.sql (solo catálogo)", catalog, "setup_produccion.sql");
