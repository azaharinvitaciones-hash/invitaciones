import "server-only";
import ExcelJS from "exceljs";
import Papa from "papaparse";

export const MAX_IMPORT_ROWS = 5000;

export type ParsedSheet = { headers: string[]; rows: string[][] };

/** Lee la primera hoja de un .xlsx o un .csv (coma o punto y coma) como texto. */
export async function parseSpreadsheet(file: File): Promise<ParsedSheet> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  let matrix: string[][];

  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    const res = Papa.parse<string[]>(text, { skipEmptyLines: "greedy", delimiter: "" });
    matrix = res.data.map((r) => r.map((c) => String(c ?? "").trim()));
  } else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets.find((w) => w.rowCount > 0) ?? wb.worksheets[0];
    if (!ws) throw new Error("EMPTY");
    matrix = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      for (let c = 1; c <= ws.columnCount; c++) values.push(row.getCell(c).text?.trim() ?? "");
      matrix.push(values);
    });
  }

  const [headers = [], ...rows] = matrix;
  if (rows.length > MAX_IMPORT_ROWS) throw new Error("TOO_BIG");
  const width = Math.max(headers.length, ...rows.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: width }, (_, i) => r[i] ?? "");
  return { headers: pad(headers).map((h, i) => h || `Columna ${i + 1}`), rows: rows.map(pad) };
}

/** Plantilla descargable con instrucciones. */
export async function buildImportTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Invitados");
  ws.columns = [
    { header: "Nombre del grupo", key: "g", width: 28 },
    { header: "Teléfono", key: "p", width: 18 },
    { header: "Cupos", key: "c", width: 8 },
    { header: "Personas", key: "n", width: 40 },
    { header: "Etiquetas", key: "t", width: 18 },
    { header: "Mesa", key: "m", width: 10 },
    { header: "Correo", key: "e", width: 26 },
    { header: "Idioma", key: "i", width: 8 },
    { header: "Notas", key: "o", width: 30 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.addRows([
    ["Familia Pérez", "300 123 4567", 4, "Jorge Pérez; Ana Ruiz", "novia, familia", "", "", "", ""],
    ["Camilo Vargas", "+57 310 555 0101", 1, "", "novio, amigos", "", "camilo@correo.com", "", ""],
    ["Primos de Miami", "+1 305 555 0123", 3, "", "novio, familia", "", "", "en", "Llegan el viernes"],
  ]);
  const help = wb.addWorksheet("Instrucciones");
  help.getColumn(1).width = 110;
  [
    "Una fila por grupo o familia (una invitación).",
    "Nombre del grupo: como aparecerá en la invitación («Familia Pérez, están invitados»). Obligatorio.",
    "Teléfono: con o sin prefijo de país. Sin prefijo se toma el país de la boda. Lo usamos para enviar por WhatsApp.",
    "Cupos: cuántas personas pueden asistir con esa invitación. Obligatorio (o se cuentan las personas).",
    "Personas: opcional, nombres separados por punto y coma.",
    "Etiquetas: opcional, separadas por coma (novia, novio, trabajo…).",
    "Mesa, Correo, Idioma (es/en) y Notas: opcionales.",
  ].forEach((line) => help.addRow([line]));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
