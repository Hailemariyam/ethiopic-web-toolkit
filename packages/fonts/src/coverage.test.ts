import { ETHIOPIC_RANGES, isEthiopicCodePoint, toCodePoints } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import {
  canRender,
  hasFullEthiopicCoverage,
  intersectRanges,
  measureEthiopicCoverage,
  missingCharacters,
  parseExemplarCharacters,
  subtractRanges,
} from "./coverage.js";
import {
  classifyLicense,
  canSelfHost,
  createAttribution,
  mustRenameWhenModified,
} from "./licensing.js";
import { FONT_FAMILIES } from "./catalog/index.js";
import { getBlockCharacters, getSampleText, SAMPLE_TEXTS, sampleToString } from "./preview.js";

const r = (start: number, end = start) => ({ start, end });

describe("range arithmetic", () => {
  it("intersects several sets", () => {
    expect(intersectRanges([[r(1, 10), r(20, 30)], [r(5, 25)], [r(0, 7), r(22, 40)]])).toEqual([
      r(5, 7),
      r(22, 25),
    ]);
    expect(intersectRanges([])).toEqual([]);
  });

  it("subtracts ranges", () => {
    expect(subtractRanges([r(1, 10), r(20, 22)], [r(3, 4), r(9, 21)])).toEqual([
      r(1, 2),
      r(5, 8),
      r(22),
    ]);
    expect(subtractRanges([r(5, 6)], [r(1, 10)])).toEqual([]);
  });
});

describe("measureEthiopicCoverage", () => {
  it("reports full coverage", () => {
    const coverage = measureEthiopicCoverage([r(0x20, 0x7e), ...ETHIOPIC_RANGES]);
    expect(coverage).toMatchObject({ covered: 523, total: 523, missing: [], unassignedMapped: 0 });
    expect(coverage.blocks.map((block) => block.covered)).toEqual([358, 26, 79, 32, 28]);
    expect(hasFullEthiopicCoverage(coverage)).toBe(true);
  });

  it("counts gaps and unassigned code points separately", () => {
    // The whole main block, assigned or not, and nothing else.
    const coverage = measureEthiopicCoverage([r(0x1200, 0x137f)]);
    expect(coverage.covered).toBe(358);
    expect(coverage.unassignedMapped).toBe(0x180 - 358);
    expect(coverage.missing[0]).toEqual(r(0x1380, 0x1399));
    expect(hasFullEthiopicCoverage(coverage)).toBe(false);
  });
});

describe("language support", () => {
  it("parses CLDR exemplar lists with ranges", () => {
    expect(parseExemplarCharacters("ሀ-ሃ ለ ለ  ሉ")).toEqual([r(0x1200, 0x1203), r(0x1208, 0x1209)]);
  });

  it("lists missing exemplar characters", () => {
    const exemplars = parseExemplarCharacters("ሀ-ሆ ቐ");
    expect(missingCharacters([r(0x1200, 0x1206)], exemplars)).toEqual([r(0x1250)]);
    expect(missingCharacters([r(0x1200, 0x1250)], exemplars)).toEqual([]);
  });

  it("checks whether a font can render text", () => {
    expect(canRender([r(0x1200, 0x1206)], "ሀሁ ሂ\nሆ")).toBe(true);
    expect(canRender([r(0x1200, 0x1206)], "ሀ ለ")).toBe(false);
  });
});

describe("licensing", () => {
  const [noto] = FONT_FAMILIES;
  const nyala = FONT_FAMILIES.find((font) => font.id === "nyala");
  const abyssinica = FONT_FAMILIES.find((font) => font.id === "abyssinica-sil");

  it("classifies licences into the SRS §8.4 situations", () => {
    expect(noto && classifyLicense(noto.license)).toEqual([
      "redistributable",
      "attribution-required",
      "modification-permitted",
    ]);
    expect(nyala && classifyLicense(nyala.license)).toEqual(["use-only", "permission-required"]);
  });

  it("answers self-hosting and renaming questions", () => {
    expect(noto && canSelfHost(noto)).toBe(true);
    expect(nyala && canSelfHost(nyala)).toBe(false);
    expect(abyssinica && mustRenameWhenModified(abyssinica)).toBe(true);
    expect(noto && mustRenameWhenModified(noto)).toBe(false);
  });

  it("writes an attribution notice", () => {
    expect(noto && createAttribution(noto)).toBe(
      "Noto Sans Ethiopic: Copyright 2022 The Noto Project Authors (https://github.com/notofonts/ethiopic). Licensed under the SIL Open Font License 1.1 (https://openfontlicense.org).",
    );
  });
});

describe("preview samples", () => {
  it("use assigned Ethiopic characters only, besides Latin and punctuation", () => {
    for (const sample of SAMPLE_TEXTS) {
      for (const codePoint of toCodePoints(sampleToString(sample))) {
        const ok = codePoint < 0x2100 || isEthiopicCodePoint(codePoint);
        expect(ok, `${sample.id}: U+${codePoint.toString(16)}`).toBe(true);
      }
      for (const segment of sample.segments) expect(["am", "en"]).toContain(segment.lang);
    }
  });

  it("keep the source's wordspace version and a spaced version of Article 1", () => {
    const wordspace = sampleToString(getSampleText("udhr-1-am-wordspace") ?? SAMPLE_TEXTS[0]!);
    const spaced = sampleToString(getSampleText("udhr-1-am") ?? SAMPLE_TEXTS[0]!);
    expect(wordspace).not.toContain(" ");
    expect(wordspace.startsWith("የሰው፡ልጅ፡ሁሉ፡ሲወለድ")).toBe(true);
    expect(spaced).not.toContain("፡");
    expect(spaced.split(" ")).toHaveLength(wordspace.split(/፡/).filter(Boolean).length);
    expect(getSampleText("missing")).toBeUndefined();
  });

  it("lists the assigned characters of a block", () => {
    expect(getBlockCharacters("ethiopic")).toHaveLength(358);
    expect(getBlockCharacters("ethiopic-extended-b")[0]).toBe("\u{1e7e0}");
    expect(() => getBlockCharacters("latin" as never)).toThrow(/Unknown Ethiopic block/);
  });
});
