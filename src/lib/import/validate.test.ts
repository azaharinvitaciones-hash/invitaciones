import { describe, expect, it } from "vitest";
import { guessMapping, validateRows } from "./validate";

const headers = ["Nombre del grupo", "Teléfono (WhatsApp)", "Cupos", "Personas", "Etiquetas", "Mesa", "Correo"];

describe("importación de invitados", () => {
  it("adivina el mapeo de columnas en español", () => {
    expect(guessMapping(headers)).toEqual({ display_name: 0, phone: 1, seats: 2, people: 3, tags: 4, table: 5, email: 6 });
    expect(guessMapping(["Invitado", "Celular", "Pases"])).toMatchObject({ display_name: 0, phone: 1, seats: 2 });
  });

  const mapping = guessMapping(headers);
  const opts = { defaultCountry: "CO" as const, existingPhones: ["+573001112233"], existingNames: ["Familia Pérez"] };

  it("normaliza a E.164 con el país de la boda y acepta prefijos ajenos", () => {
    const r = validateRows(
      [
        ["Familia Ruiz", "300 555 0101", "3", "", "novia, Familia", "", ""],
        ["Primos de Miami", "+1 305 555 0123", "2", "", "", "", ""],
      ],
      mapping,
      opts,
    );
    expect(r.rows.map((x) => x.data?.phone_e164)).toEqual(["+573005550101", "+13055550123"]);
    expect(r.rows[0]!.data!.tags).toEqual(["novia", "familia"]);
    expect(r.valid).toBe(2);
  });

  it("detecta errores por fila con número de línea de Excel", () => {
    const r = validateRows(
      [
        ["", "", "", "", "", "", ""], // vacía: se ignora
        ["Familia A", "123", "2", "", "", "", ""], // teléfono inválido
        ["Familia B", "3005550102", "", "", "", "", ""], // cupos vacíos
        ["Familia C", "3005550102", "2", "", "", "", ""], // ok
        ["Familia D", "3005550102", "2", "", "", "", ""], // repetido en archivo
        ["Familia E", "3001112233", "1", "", "", "", ""], // ya existe en la boda
        ["Familia F", "", "1", "Ana; Luis", "", "", ""], // más personas que cupos
        ["Familia G", "", "abc", "", "", "", ""], // cupos inválidos
      ],
      mapping,
      opts,
    );
    const codes = Object.fromEntries(r.rows.map((x) => [x.line, x.errors.map((e) => e.code)]));
    expect(codes).toEqual({
      3: ["phone_invalid"],
      4: ["seats_empty"],
      5: [],
      6: ["phone_dup_file"],
      7: ["phone_dup_existing"],
      8: ["seats_less_than_people"],
      9: ["seats_invalid"],
    });
    expect(r.rows.find((x) => x.line === 6)!.errors[0]!.ref).toBe(5);
    expect(r.valid).toBe(1);
  });

  it("deduce cupos y nombre desde las personas, con advertencia", () => {
    const r = validateRows([["", "", "", "Carlos Ruiz; Marta Gil", "", "", ""]], mapping, opts);
    const row = r.rows[0]!;
    expect(row.data).toMatchObject({ display_name: "Carlos Ruiz y acompañantes", seats_allocated: 2, people: ["Carlos Ruiz", "Marta Gil"] });
    expect(row.warnings.map((w) => w.code)).toEqual(["name_from_people", "seats_from_people", "no_phone"]);
  });

  it("advierte nombres duplicados (ignorando 'Familia')", () => {
    const r = validateRows([["Pérez", "", "2", "", "", "", ""]], mapping, opts);
    expect(r.rows[0]!.warnings.map((w) => w.code)).toContain("name_dup_existing");
  });

  it("procesa 150 filas rápido", () => {
    const rows = Array.from({ length: 150 }, (_, i) => [`Grupo ${i}`, `300 555 ${String(1000 + i)}`, "2", "", "", "", ""]);
    const t = performance.now();
    const r = validateRows(rows, mapping, opts);
    expect(r.valid).toBe(150);
    expect(r.totalSeats).toBe(300);
    expect(performance.now() - t).toBeLessThan(500);
  });
});
