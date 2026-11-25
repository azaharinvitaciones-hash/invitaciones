import { describe, expect, it } from "vitest";
import { toE164 } from "./phone";

describe("toE164", () => {
  it.each([
    ["300 123 4567", "CO", "+573001234567"],
    ["+57 300-123-4567", "CO", "+573001234567"],
    ["0057 3001234567", "MX", "+573001234567"],
    ["55 1234 5678", "MX", "+525512345678"],
    ["099 123 4567", "EC", "+593991234567"],
    ["(305) 555-0123", "US", "+13055550123"],
    ["5512 3456", "GT", "+50255123456"],
    ["9 6123 4567", "CL", "+56961234567"],
  ] as const)("%s (%s) → %s", (raw, country, expected) => {
    const r = toE164(raw, country);
    expect(r).toMatchObject({ ok: true, e164: expected });
  });

  it("detecta vacíos e inválidos", () => {
    expect(toE164("", "CO")).toEqual({ ok: false, error: "empty" });
    expect(toE164("123", "CO")).toEqual({ ok: false, error: "invalid" });
  });
});
