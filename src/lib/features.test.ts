import { describe, expect, it } from "vitest";
import { computeFeatures, FeatureNotIncludedError, normalizeFeatures, requireFeature } from "./features";

const esencial = { named_passes: false, menu_allergies: false, export_level: "basica", design_rounds: 1, online_months: 6 };

describe("features", () => {
  it("aplica plan, add-ons y overrides en ese orden", () => {
    const f = computeFeatures(esencial, [{ photo_album: true }, { second_language: true }], { design_rounds: 3 });
    expect(f.photo_album).toBe(true);
    expect(f.second_language).toBe(true);
    expect(f.named_passes).toBe(false);
    expect(f.design_rounds).toBe(3);
  });

  it("el override puede apagar algo del plan", () => {
    const f = computeFeatures({ ...esencial, named_passes: true }, [], { named_passes: false });
    expect(f.named_passes).toBe(false);
  });

  it("normaliza valores inválidos a los de por defecto", () => {
    const f = normalizeFeatures({ named_passes: "sí", export_level: "total", design_rounds: -1 });
    expect(f.named_passes).toBe(false);
    expect(f.export_level).toBe("basica");
    expect(f.design_rounds).toBe(1);
  });

  it("requireFeature lanza un error tipado", () => {
    expect(() => requireFeature(normalizeFeatures(esencial), "wa_reminders")).toThrow(FeatureNotIncludedError);
    expect(() => requireFeature(normalizeFeatures({ wa_reminders: true }), "wa_reminders")).not.toThrow();
  });
});
