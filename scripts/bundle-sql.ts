/**
 * Une migraciones + seed en un solo archivo para pegar en el SQL Editor de Supabase.
 *   npm run db:bundle  →  supabase/setup_completo.sql
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const dir = join(root, "supabase", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const parts = [
  "-- =============================================================================",
  "-- SETUP COMPLETO · generado por `npm run db:bundle`. No editar a mano.",
  `-- Incluye: ${files.join(", ")} y seed.sql`,
  "-- Ejecutar UNA vez en un proyecto vacío (SQL Editor → New query → Run).",
  "-- =============================================================================",
  "",
];
for (const f of files) parts.push(`-- >>> ${f}`, readFileSync(join(dir, f), "utf8"), "");
parts.push("-- >>> seed.sql", readFileSync(join(root, "supabase", "seed.sql"), "utf8"));

const out = join(root, "supabase", "setup_completo.sql");
writeFileSync(out, parts.join("\n"));
console.log(`Escrito ${out}`);
