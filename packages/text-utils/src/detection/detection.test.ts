import { describe, expect, it } from "vitest";
import {
  containsEthiopic,
  countEthiopicCharacters,
  getEthiopicCharacters,
  isEthiopic,
  isEthiopicCharacter,
} from "./detection.js";

describe("Ethiopic detection", () => {
  it("finds Ethiopic characters of every kind, in every block", () => {
    for (const text of ["ሀ", "።", "፩", "፟", "᎐", "ⶀ", "ꬁ", "\u{1e7e0}"]) {
      expect(containsEthiopic(`abc ${text}`), text).toBe(true);
      expect(isEthiopicCharacter(text), text).toBe(true);
    }
  });

  it("finds nothing in text without Ethiopic", () => {
    expect(containsEthiopic("")).toBe(false);
    expect(containsEthiopic("Hello, world: 1984")).toBe(false);
    expect(containsEthiopic("቉")).toBe(false); // unassigned inside the Ethiopic block
    expect(isEthiopicCharacter("ሀሀ")).toBe(false);
    expect(isEthiopicCharacter(0x1249)).toBe(false);
  });

  it("tells Ethiopic text from mixed text", () => {
    expect(isEthiopic("ሰላም")).toBe(true);
    expect(isEthiopic("ሰላም፡ዓለም።")).toBe(true);
    expect(isEthiopic("“ሰላም” 2026! 😀")).toBe(true); // shared punctuation, digits, emoji
    expect(isEthiopic("ሰ\u030e")).toBe(true); // a combining mark Unicode lists for Ethiopic
    expect(isEthiopic("ሰላም hello")).toBe(false);
    expect(isEthiopic("ሰላም቉")).toBe(false);
    expect(isEthiopic("ሰላም\ud800")).toBe(false);
    expect(isEthiopic("2026")).toBe(false);
    expect(isEthiopic("")).toBe(false);
  });

  it("lists and counts the Ethiopic characters, astral ones included", () => {
    expect(getEthiopicCharacters("ሰላም, world።")).toEqual(["ሰ", "ላ", "ም", "።"]);
    expect(getEthiopicCharacters("a\u{1e7e0}b")).toEqual(["\u{1e7e0}"]);
    expect(getEthiopicCharacters("ሀሀ")).toEqual(["ሀ", "ሀ"]);
    expect(countEthiopicCharacters("ሰላም hi ፩")).toBe(4);
    expect(countEthiopicCharacters("")).toBe(0);
  });

  it("rejects input that isn't a string", () => {
    expect(() => containsEthiopic(42 as unknown as string)).toThrow(
      "text must be a string, got 42",
    );
    expect(() => isEthiopic(undefined as unknown as string)).toThrow(/must be a string/);
    expect(() => getEthiopicCharacters(null as unknown as string)).toThrow(/got null/);
  });
});
