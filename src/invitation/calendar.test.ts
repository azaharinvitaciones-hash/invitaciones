import { describe, expect, it } from "vitest";
import { buildIcs, googleCalendarUrl, toUtcStamp } from "./calendar";

const event = {
  uid: "abc@invitaciones",
  title: "Boda de Valentina & Andrés",
  start: "2027-04-24T21:00:00Z",
  location: "Hacienda Los Arrayanes, Km 3 vía Chía–Cajicá",
  description: "Ceremonia; luego recepción",
};

describe("calendario", () => {
  it("formatea en UTC compacto", () => {
    expect(toUtcStamp(new Date("2027-04-24T21:00:00.000Z"))).toBe("20270424T210000Z");
  });

  it("genera un .ics válido con escapes y fin por defecto de 6 h", () => {
    const ics = buildIcs(event, new Date("2026-11-24T00:00:00Z"));
    expect(ics).toContain("DTSTART:20270424T210000Z");
    expect(ics).toContain("DTEND:20270425T030000Z");
    expect(ics).toContain("LOCATION:Hacienda Los Arrayanes\\, Km 3 vía Chía–Cajicá");
    expect(ics).toContain("DESCRIPTION:Ceremonia\\; luego recepción");
    expect(ics.endsWith("\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("arma el enlace de Google Calendar", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.searchParams.get("dates")).toBe("20270424T210000Z/20270425T030000Z");
    expect(url.searchParams.get("text")).toBe(event.title);
  });
});
