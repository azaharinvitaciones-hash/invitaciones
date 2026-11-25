/** "Valentina & Andrés" → "valentina-y-andres" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function weddingSlug(p1: string, p2?: string | null): string {
  return slugify(p2 ? `${p1} y ${p2}` : p1) || "boda";
}

/** "Sofía y Mateo" / "Sofía & Mateo" / "Sofía, Mateo" → ["Sofía", "Mateo"] */
export function splitCoupleNames(input: string): [string, string | null] {
  const parts = input
    .split(/\s+(?:y|e|&)\s+|\s*[&,+]\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return [parts[0] ?? input.trim(), parts[1] ?? null];
}
