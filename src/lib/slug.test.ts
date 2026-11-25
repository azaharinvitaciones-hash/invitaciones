import { describe, expect, it } from "vitest";
import { slugify, splitCoupleNames, weddingSlug } from "./slug";

describe("slug", () => {
  it("quita acentos y símbolos", () => {
    expect(slugify("Valentina & Andrés")).toBe("valentina-y-andres");
    expect(weddingSlug("María José", "Íñigo")).toBe("maria-jose-y-inigo");
    expect(weddingSlug("Camila")).toBe("camila");
  });
  it("separa los nombres de la pareja", () => {
    expect(splitCoupleNames("Sofía y Mateo")).toEqual(["Sofía", "Mateo"]);
    expect(splitCoupleNames("Ana & Luis")).toEqual(["Ana", "Luis"]);
    expect(splitCoupleNames("Lucía e Iván")).toEqual(["Lucía", "Iván"]);
    expect(splitCoupleNames("Camila")).toEqual(["Camila", null]);
  });
});
