import { describe, expect, it } from "vitest";
import { utcToZoned, zonedToUtc } from "./tz";

describe("zonas horarias", () => {
  it("Bogotá (UTC-5, sin horario de verano)", () => {
    expect(zonedToUtc("2027-04-24", "16:00", "America/Bogota").toISOString()).toBe("2027-04-24T21:00:00.000Z");
  });
  it("Santiago en invierno y verano", () => {
    expect(zonedToUtc("2027-07-10", "18:00", "America/Santiago").toISOString()).toBe("2027-07-10T22:00:00.000Z");
    expect(zonedToUtc("2027-01-10", "18:00", "America/Santiago").toISOString()).toBe("2027-01-10T21:00:00.000Z");
  });
  it("Nueva York con horario de verano", () => {
    expect(zonedToUtc("2027-06-12", "17:00", "America/New_York").toISOString()).toBe("2027-06-12T21:00:00.000Z");
  });
  it("ida y vuelta", () => {
    const at = zonedToUtc("2027-12-31", "23:30", "America/Mexico_City");
    expect(utcToZoned(at, "America/Mexico_City")).toEqual({ date: "2027-12-31", time: "23:30" });
  });
});
