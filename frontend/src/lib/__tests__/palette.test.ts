import { describe, expect, it } from "vitest";
import { getClusterColor, TROPICAL_PALETTE } from "../palette";

describe("Tropical Wildlife Palette", () => {
  it("exposes reference tropical hex tokens", () => {
    expect(TROPICAL_PALETTE.yellowMetal).toBe("#6C6139");
    expect(TROPICAL_PALETTE.satinLinen).toBe("#E9E9D7");
    expect(TROPICAL_PALETTE.jaffa).toBe("#EA8C42");
    expect(TROPICAL_PALETTE.olivine).toBe("#A3BD7A");
  });

  it("maps cluster IDs deterministically to distinct palette colors", () => {
    expect(getClusterColor(0)).toBe("#A3BD7A");
    expect(getClusterColor(1)).toBe("#EA8C42");
    expect(getClusterColor(12)).toBe(getClusterColor(0));
  });
});
