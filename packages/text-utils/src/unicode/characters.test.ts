import { ETHIOPIC_BLOCKS, ETHIOPIC_RANGES, UNICODE_VERSION } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import {
  getEthiopicCharacterInfo,
  getEthiopicCharacterKind,
  getEthiopicNumeralValue,
  isEthiopicCombiningMark,
  isEthiopicNumeral,
  isEthiopicPunctuation,
  isEthiopicSyllable,
  isEthiopicTonalMark,
} from "./characters.js";
import {
  UCD_CATEGORIES,
  UCD_CHART_GROUPS,
  UCD_NAMES,
  UCD_NUMERIC_VALUES,
  UCD_RANGES,
  UCD_VERSION,
} from "./data.generated.js";

const allCodePoints = ETHIOPIC_RANGES.flatMap(({ start, end }) =>
  Array.from({ length: end - start + 1 }, (_, offset) => start + offset),
);

describe("generated Unicode data", () => {
  it("is for the Unicode version @ethiopic/core follows", () => {
    expect(UCD_VERSION.startsWith(`${UNICODE_VERSION}.`)).toBe(true);
  });

  it("covers exactly the assigned Ethiopic code points of @ethiopic/core", () => {
    expect(UCD_RANGES.map(([start, end]) => ({ start, end }))).toEqual(
      ETHIOPIC_RANGES.map(({ start, end }) => ({ start, end })),
    );
    expect(UCD_NAMES.split("|")).toHaveLength(523);
  });

  it("agrees with the JavaScript engine's General_Category for every code point", () => {
    for (const codePoint of allCodePoints) {
      const category = getEthiopicCharacterInfo(codePoint)?.generalCategory as string;
      const pattern = new RegExp(`^\\p{gc=${category}}$`, "u");
      expect(pattern.test(String.fromCodePoint(codePoint)), codePoint.toString(16)).toBe(true);
    }
    expect(UCD_CATEGORIES.map(([, , category]) => category)).toEqual(["Mn", "Po", "No", "So"]);
  });

  it("orders the chart groups and keeps each inside one block", () => {
    UCD_CHART_GROUPS.forEach(([start], index) => {
      const next = UCD_CHART_GROUPS[index + 1];
      if (next) expect(next[0]).toBeGreaterThan(start);
    });
    for (const block of ETHIOPIC_BLOCKS) {
      const first = allCodePoints.find((codePoint) => codePoint >= block.start) as number;
      expect(
        UCD_CHART_GROUPS.some(([start]) => start === first),
        block.name,
      ).toBe(true);
    }
  });
});

describe("getEthiopicCharacterInfo", () => {
  it("describes a syllable of the main matrix", () => {
    expect(getEthiopicCharacterInfo("ሷ")).toEqual({
      character: "ሷ",
      codePoint: 0x1237,
      name: "ETHIOPIC SYLLABLE SWA",
      generalCategory: "Lo",
      kind: "syllable",
      block: "ethiopic",
      chartGroup: "Syllables",
      order: 8,
    });
  });

  it("describes characters of every kind", () => {
    expect(getEthiopicCharacterInfo("፟")).toMatchObject({
      name: "ETHIOPIC COMBINING GEMINATION MARK",
      kind: "combining-mark",
      generalCategory: "Mn",
      chartGroup: "Combining marks",
    });
    expect(getEthiopicCharacterInfo("።")).toMatchObject({
      name: "ETHIOPIC FULL STOP",
      kind: "punctuation",
      chartGroup: "Punctuation",
    });
    expect(getEthiopicCharacterInfo("፱")).toMatchObject({
      name: "ETHIOPIC DIGIT NINE",
      kind: "digit",
      numericValue: 9,
      chartGroup: "Digits",
    });
    expect(getEthiopicCharacterInfo("፼")).toMatchObject({
      name: "ETHIOPIC NUMBER TEN THOUSAND",
      kind: "number",
      numericValue: 10000,
      chartGroup: "Numbers",
    });
    expect(getEthiopicCharacterInfo(0x1399)).toMatchObject({
      name: "ETHIOPIC TONAL MARK KURT",
      kind: "tonal-mark",
      generalCategory: "So",
      block: "ethiopic-supplement",
      chartGroup: "Tonal marks",
    });
  });

  it("describes syllables of the extension blocks, which have no vowel order", () => {
    const blin = getEthiopicCharacterInfo("ⶓ");
    expect(blin).toMatchObject({
      name: "ETHIOPIC SYLLABLE GGWA",
      block: "ethiopic-extended",
      chartGroup: "Syllables for Blin",
    });
    expect(blin).not.toHaveProperty("order");
    expect(getEthiopicCharacterInfo("\u{1e7e0}")).toMatchObject({
      name: "ETHIOPIC SYLLABLE HHYA",
      block: "ethiopic-extended-b",
      chartGroup: "Syllables for Gurage",
    });
    expect(getEthiopicCharacterInfo(0xab20)?.chartGroup).toBe("Gumuz");
  });

  it("names every code point consistently with its kind", () => {
    const prefixes = {
      syllable: "ETHIOPIC SYLLABLE ",
      "combining-mark": "ETHIOPIC COMBINING ",
      digit: "ETHIOPIC DIGIT ",
      number: "ETHIOPIC NUMBER ",
      "tonal-mark": "ETHIOPIC TONAL MARK ",
      punctuation: "ETHIOPIC ",
    };
    for (const codePoint of allCodePoints) {
      const info = getEthiopicCharacterInfo(codePoint);
      expect(info, codePoint.toString(16)).toBeDefined();
      expect(info?.name.startsWith(prefixes[info.kind]), info?.name).toBe(true);
      expect(Object.isFrozen(info)).toBe(true);
    }
    const kinds = allCodePoints.map((codePoint) => getEthiopicCharacterKind(codePoint));
    const count = (kind: string) => kinds.filter((entry) => entry === kind).length;
    expect([count("syllable"), count("combining-mark"), count("punctuation")]).toEqual([481, 3, 9]);
    expect([count("digit"), count("number"), count("tonal-mark")]).toEqual([9, 11, 10]);
  });

  it("returns undefined for anything but one assigned Ethiopic character", () => {
    expect(getEthiopicCharacterInfo("A")).toBeUndefined();
    expect(getEthiopicCharacterInfo(0x1249)).toBeUndefined(); // unassigned inside the block
    expect(getEthiopicCharacterInfo("ሰላ")).toBeUndefined();
    expect(getEthiopicCharacterInfo("")).toBeUndefined();
    expect(getEthiopicCharacterInfo(-1)).toBeUndefined();
    expect(getEthiopicCharacterInfo(1.5)).toBeUndefined();
    expect(getEthiopicCharacterInfo(null as unknown as string)).toBeUndefined();
  });
});

describe("numeral values", () => {
  it("match Numeric_Value in UnicodeData.txt", () => {
    expect(UCD_NUMERIC_VALUES).toHaveLength(20);
    for (const [codePoint, value] of UCD_NUMERIC_VALUES) {
      expect(getEthiopicNumeralValue(codePoint)).toBe(value);
      expect(getEthiopicNumeralValue(String.fromCodePoint(codePoint))).toBe(value);
    }
  });

  it("are undefined for anything else", () => {
    expect(getEthiopicNumeralValue("1")).toBeUndefined();
    expect(getEthiopicNumeralValue("ሀ")).toBeUndefined();
    expect(getEthiopicNumeralValue("፩፪")).toBeUndefined();
    expect(getEthiopicNumeralValue(0x137d)).toBeUndefined();
  });
});

describe("classification predicates", () => {
  it("classify single characters", () => {
    expect(isEthiopicSyllable("ሀ")).toBe(true);
    expect(isEthiopicSyllable("\u{1e7e0}")).toBe(true);
    expect(isEthiopicSyllable("።")).toBe(false);
    expect(isEthiopicPunctuation("፡")).toBe(true);
    expect(isEthiopicPunctuation(":")).toBe(false);
    expect(isEthiopicNumeral("፻")).toBe(true);
    expect(isEthiopicNumeral("1")).toBe(false);
    expect(isEthiopicCombiningMark("፝")).toBe(true);
    expect(isEthiopicCombiningMark("\u0301")).toBe(false);
    expect(isEthiopicTonalMark(0x1390)).toBe(true);
    expect(isEthiopicTonalMark("ሀ")).toBe(false);
    expect(getEthiopicCharacterKind("x")).toBeUndefined();
    expect(getEthiopicCharacterKind("ሀሀ")).toBeUndefined();
  });
});
