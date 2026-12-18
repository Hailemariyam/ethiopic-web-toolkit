import { describe, expect, it } from "vitest";
import { getEthiopicCharacterInfo } from "./characters.js";
import { getSyllableOrder, getSyllableSeries, toSyllableOrder } from "./syllables.js";

/** The vowel each order's name ends with (The Unicode Standard, §19.1 and the code charts). */
const ORDER_SUFFIX = [/A$/, /U$/, /I$/, /AA$/, /EE$/, /[^E]E$/, /O$/, /(WA|WAA|OA)$/];
const VOWEL = /(WAA|WA|OA|AA|EE|A|U|I|E|O)$/;

describe("syllable matrix", () => {
  it("matches the character names of all 323 syllables in U+1200–U+1357", () => {
    let checked = 0;
    for (let codePoint = 0x1200; codePoint <= 0x1357; codePoint++) {
      const info = getEthiopicCharacterInfo(codePoint);
      if (!info) {
        expect(getSyllableOrder(codePoint)).toBeUndefined();
        continue;
      }
      checked++;
      const order = getSyllableOrder(codePoint) as number;
      expect(info.kind).toBe("syllable");
      expect(info.order).toBe(order);
      expect(info.name, info.name).toMatch(ORDER_SUFFIX[order - 1] as RegExp);
    }
    expect(checked).toBe(323);
  });

  it("gives every series one consonant, as its names show", () => {
    for (let first = 0x1200; first <= 0x1357; first += 8) {
      const consonants = new Set(
        (getSyllableSeries(first) ?? [])
          .filter((syllable) => syllable !== undefined)
          .map((syllable) => getEthiopicCharacterInfo(syllable)?.name.replace(VOWEL, ""))
          // The 8th order adds W to the consonant (LWA): compare without it.
          .map((consonant) => consonant?.replace(/W$/, "")),
      );
      expect(consonants.size, first.toString(16)).toBe(1);
    }
  });

  it("gives orders and series", () => {
    expect(getSyllableOrder("ሰ")).toBe(1);
    expect(getSyllableOrder("ስ")).toBe(6);
    expect(getSyllableOrder("ቋ")).toBe(4);
    expect(getSyllableSeries("ሳ")).toEqual(["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"]);
    expect(getSyllableSeries("ቋ")).toEqual([
      "ቈ",
      undefined,
      "ቊ",
      "ቋ",
      "ቌ",
      "ቍ",
      undefined,
      undefined,
    ]);
    expect(Object.isFrozen(getSyllableSeries("ሀ"))).toBe(true);
  });

  it("changes the vowel order within a series", () => {
    expect(toSyllableOrder("ሰ", 6)).toBe("ስ");
    expect(toSyllableOrder("ስ", 1)).toBe("ሰ");
    expect(toSyllableOrder("ፐ", 8)).toBe("ፗ");
    expect(toSyllableOrder("ቈ", 2)).toBeUndefined();
    expect(toSyllableOrder("ሰ", 9 as 1)).toBeUndefined();
    expect(toSyllableOrder("ሰ", 1.5 as 1)).toBeUndefined();
  });

  it("leaves out everything outside the main matrix", () => {
    for (const character of ["ⶀ", "\u{1e7e0}", "ꬁ", "ᎀ", "ፘ", "።", "፩", "A", "ሰላ", 0x1249]) {
      expect(getSyllableOrder(character)).toBeUndefined();
      expect(getSyllableSeries(character)).toBeUndefined();
      expect(toSyllableOrder(character, 1)).toBeUndefined();
    }
  });
});
