import { describe, expect, it } from "vitest";
import { getGeneralCategory } from "./categories.js";

describe("getGeneralCategory", () => {
  it("classifies characters of many categories", () => {
    const cases: [string | number, string][] = [
      ["ሀ", "Lo"],
      ["a", "Ll"],
      ["A", "Lu"],
      ["ǅ", "Lt"],
      ["ʰ", "Lm"],
      ["፟", "Mn"],
      ["\u0903", "Mc"],
      ["\u20dd", "Me"],
      ["7", "Nd"],
      ["Ⅻ", "Nl"],
      ["፩", "No"],
      ["_", "Pc"],
      ["-", "Pd"],
      ["(", "Ps"],
      [")", "Pe"],
      ["«", "Pi"],
      ["»", "Pf"],
      ["።", "Po"],
      ["+", "Sm"],
      ["$", "Sc"],
      ["^", "Sk"],
      ["᎐", "So"],
      [" ", "Zs"],
      ["\u2028", "Zl"],
      ["\u2029", "Zp"],
      ["\u0007", "Cc"],
      ["\u200d", "Cf"],
      ["\ud800", "Cs"],
      [0xe000, "Co"],
      [0x1249, "Cn"],
    ];
    for (const [character, category] of cases) {
      expect(getGeneralCategory(character), String(character)).toBe(category);
    }
  });

  it("returns undefined for anything but one character", () => {
    expect(getGeneralCategory("ab")).toBeUndefined();
    expect(getGeneralCategory("")).toBeUndefined();
    expect(getGeneralCategory(0x110000)).toBeUndefined();
  });
});
