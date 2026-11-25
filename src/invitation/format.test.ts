import { describe, expect, it } from "vitest";
import { countdownParts, formatDotDate, formatLongDate, formatTime } from "./format";

describe("formato en la zona del evento", () => {
  const iso = "2027-04-24T21:00:00Z"; // 4:00 p. m. en Bogotá

  it("muestra la hora del evento sin importar la zona del invitado", () => {
    expect(formatTime(iso, "America/Bogota")).toMatch(/^4:00\s?p/);
    expect(formatTime(iso, "America/Mexico_City")).toMatch(/^3:00\s?p/);
  });

  it("fecha larga y con puntos", () => {
    expect(formatLongDate(iso, "America/Bogota")).toBe("sábado, 24 de abril de 2027");
    expect(formatDotDate(iso, "America/Bogota")).toBe("24 · 04 · 2027");
  });

  it("cuenta regresiva", () => {
    const now = new Date("2027-04-23T20:59:30Z").getTime();
    expect(countdownParts(iso, now)).toEqual({ days: 1, hours: 0, minutes: 0, seconds: 30, done: false });
    expect(countdownParts(iso, new Date("2028-01-01").getTime()).done).toBe(true);
  });
});

describe("etiqueta de zona horaria", () => {
  it("es corta y sin 'estándar'", async () => {
    const { timeZoneLabel } = await import("./format");
    expect(timeZoneLabel("America/Bogota", "2027-04-24T21:00:00Z")).toBe("hora de Colombia");
    expect(timeZoneLabel("America/Mexico_City", "2027-06-12T23:00:00Z")).not.toMatch(/estándar/);
  });
});
