import type { ChangeRequestRow } from "./repo";

/** Fechas formateadas en el servidor (el Intl del navegador puede diferir y romper la hidratación). */
export function withLabels(rows: ChangeRequestRow[]) {
  const f = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", hour12: true });
  return rows.map((r) => ({ ...r, created_label: f.format(new Date(r.created_at)) }));
}
