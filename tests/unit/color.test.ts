import { describe, expect, it } from "vitest";
import { contrastRatio, readableWithWhite } from "@/lib/domain/color";

describe("контраст цвета категории", () => {
  it("чёрный на белом — 21:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });
  it("цвета сида читаются с белым текстом", () => {
    for (const c of ["#2f7d4f", "#c4532d", "#2b5c9e", "#a8326b", "#6b4fa0", "#9a6b12"]) expect(readableWithWhite(c)).toBe(true);
  });
  it("светлые цвета не проходят", () => {
    expect(readableWithWhite("#ffc21a")).toBe(false);
    expect(readableWithWhite("#8fd19e")).toBe(false);
  });
});
