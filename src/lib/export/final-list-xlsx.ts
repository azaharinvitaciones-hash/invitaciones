import "server-only";
import ExcelJS from "exceljs";
import type { FinalList } from "./final-list";

const fmtDate = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("es", { dateStyle: "full", timeStyle: "short", hour12: true, timeZone: tz }).format(new Date(d));

function sheet(wb: ExcelJS.Workbook, name: string, columns: { header: string; key: string; width: number }[], rows: Record<string, unknown>[]) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns;
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3ECE0" } };
  ws.addRows(rows);
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return ws;
}

/** Excel de la lista final. Nivel "basica": nombres y cantidades; "completa": menús, alergias, mesas y teléfonos. */
export async function finalListXlsx(list: FinalList): Promise<Buffer> {
  const full = list.wedding.level === "completa";
  const wb = new ExcelJS.Workbook();
  wb.creator = "Invitaciones";

  const summary = wb.addWorksheet("Resumen");
  summary.getColumn(1).width = 34;
  summary.getColumn(2).width = 40;
  summary.addRow([list.wedding.title]).font = { bold: true, size: 16 };
  summary.addRow([fmtDate(list.wedding.event_at, list.wedding.timezone)]);
  summary.addRow([]);
  const t = list.totals;
  [
    ["Personas que asisten", t.people],
    ["Invitaciones confirmadas", t.groups],
    ...(full
      ? [
          ["Niños (menú infantil)", t.children],
          ["Personas con alergias o restricciones", t.withAllergies],
        ]
      : []),
    ["Invitaciones sin respuesta", t.pendingGroups],
    ["Invitaciones que no asistirán", t.declinedGroups],
  ].forEach((r) => summary.addRow(r));
  if (full && list.menus.length) {
    summary.addRow([]);
    summary.addRow(["Menús"]).font = { bold: true };
    list.menus.forEach((m) => summary.addRow([m.menu, m.count]));
  }
  summary.addRow([]);
  summary.addRow([`Generado el ${new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(new Date())}`]).font = {
    italic: true,
    color: { argb: "FF777777" },
  };

  sheet(
    wb,
    "Asistentes",
    full
      ? [
          { header: "Mesa", key: "table", width: 12 },
          { header: "Invitación", key: "group_name", width: 28 },
          { header: "Nombre", key: "full_name", width: 28 },
          { header: "Menú", key: "menu", width: 16 },
          { header: "Alergias / restricciones", key: "allergies", width: 30 },
          { header: "Teléfono", key: "phone", width: 18 },
        ]
      : [
          { header: "Invitación", key: "group_name", width: 30 },
          { header: "Nombre", key: "full_name", width: 30 },
        ],
    list.people.map((p) => ({ ...p, table: p.table ?? "" })),
  );

  sheet(
    wb,
    "Invitaciones",
    [
      { header: "Invitación", key: "group_name", width: 30 },
      { header: "Asisten", key: "attending", width: 10 },
      ...(full
        ? [
            { header: "Cupos", key: "seats", width: 8 },
            { header: "Mesa", key: "table", width: 12 },
            { header: "Teléfono", key: "phone", width: 18 },
          ]
        : []),
    ],
    list.groups.map((g) => ({ ...g, table: g.table ?? "" })),
  );

  if (full) {
    sheet(
      wb,
      "Mesas",
      [
        { header: "Mesa", key: "table", width: 14 },
        { header: "Personas", key: "people", width: 10 },
        { header: "Invitaciones", key: "groups", width: 80 },
      ],
      list.tables.map((x) => ({ ...x, groups: x.groups.join(", ") })),
    );
    sheet(
      wb,
      "Alergias",
      [
        { header: "Nombre", key: "full_name", width: 28 },
        { header: "Invitación", key: "group_name", width: 28 },
        { header: "Mesa", key: "table", width: 12 },
        { header: "Alergias / restricciones", key: "allergies", width: 40 },
      ],
      list.allergies.map((a) => ({ ...a, table: a.table ?? "" })),
    );
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
