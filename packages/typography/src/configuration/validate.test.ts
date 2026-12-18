import { describe, expect, it } from "vitest";

import { validateTypographyOptions } from "../index.js";

const paths = (value: unknown, preset = false) =>
  validateTypographyOptions(value, { preset }).map((issue) => issue.path);

describe("validateTypographyOptions", () => {
  it("accepts empty and complete options", () => {
    expect(validateTypographyOptions({})).toEqual([]);
    expect(
      validateTypographyOptions({
        preset: "editorial",
        ethiopic: {
          family: "Noto Serif Ethiopic",
          fallbacks: ["Nyala"],
          generic: "serif",
          weight: 400,
          boldWeight: 700,
          lineHeight: 1.8,
          letterSpacing: 0.01,
          wordSpacing: "0.1em",
          wordBreak: "break-all",
          emphasis: "underline",
          synthesis: { weight: true, style: false },
          underline: { thickness: "from-font", offset: "0.2em" },
          headings: { weight: 700, lineHeight: 1.4 },
        },
        latin: { family: "Inter", underline: { thickness: 0.08, offset: -1 } },
        letterSpacing: { latin: "normal" },
        fontSize: { base: 1, ratio: 1.25 },
        headings: { titleAlign: "center" },
        textAlign: "justify",
        measure: 70,
        tabularNumbers: "tables",
        kerning: "normal",
        languages: ["am", "om-Ethi"],
      }),
    ).toEqual([]);
  });

  it("rejects values that aren't objects", () => {
    expect(paths(null)).toEqual([""]);
    expect(paths([])).toEqual([""]);
    expect(paths({ ethiopic: "Nyala", fontSize: 16, headings: [] })).toEqual([
      "ethiopic",
      "fontSize",
      "headings",
    ]);
    expect(paths({ latin: { synthesis: true, underline: "2px", headings: 700 } })).toEqual([
      "latin.synthesis",
      "latin.underline",
      "latin.headings",
    ]);
  });

  it("reports misspelled options, including keys that would pollute prototypes", () => {
    const fromJson: unknown = JSON.parse('{"__proto__": {"x": 1}, "lineheight": 1.5}');
    expect(paths(fromJson)).toEqual(["__proto__", "lineheight"]);
    expect(
      paths({ ethiopic: { size: 16 }, fontSize: { scale: 1.2 }, headings: { align: "x" } }),
    ).toEqual(["ethiopic.size", "fontSize.scale", "headings.align"]);
    expect(
      paths({
        latin: {
          synthesis: { smallCaps: false },
          underline: { color: "red" },
          headings: { size: 2 },
        },
      }),
    ).toEqual(["latin.synthesis.smallCaps", "latin.underline.color", "latin.headings.size"]);
    expect(paths({ lineHeight: { amharic: 1.8 } })).toEqual(["lineHeight.amharic"]);
  });

  it("rejects preset and languages in a preset's options", () => {
    expect(paths({ preset: "general-web", languages: ["am"], measure: 60 }, true)).toEqual([
      "preset",
      "languages",
    ]);
  });

  it("checks family names", () => {
    expect(
      paths({
        ethiopic: { family: "", fallbacks: ["Nyala", "  ", "a\nb", 3] },
        latin: { family: "x".repeat(201), fallbacks: "Arial" },
      }),
    ).toEqual([
      "ethiopic.family",
      "ethiopic.fallbacks[1]",
      "ethiopic.fallbacks[2]",
      "ethiopic.fallbacks[3]",
      "latin.family",
      "latin.fallbacks",
    ]);
    expect(paths({ latin: { fallbacks: Array.from({ length: 21 }, () => "Arial") } })).toEqual([
      "latin.fallbacks",
    ]);
  });

  it("checks numbers against their ranges", () => {
    expect(
      paths({
        ethiopic: {
          weight: 1001,
          boldWeight: "bold",
          lineHeight: 3.5,
          headings: { weight: 0, lineHeight: 0.9 },
        },
        fontSize: { base: 0.4, ratio: 2.5 },
        measure: 10,
      }),
    ).toEqual([
      "ethiopic.weight",
      "ethiopic.boldWeight",
      "ethiopic.lineHeight",
      "ethiopic.headings.weight",
      "ethiopic.headings.lineHeight",
      "fontSize.base",
      "fontSize.ratio",
      "measure",
    ]);
    expect(paths({ measure: 60.5 })).toEqual(["measure"]);
    expect(paths({ lineHeight: Number.NaN, latin: { weight: Number.POSITIVE_INFINITY } })).toEqual([
      "latin.weight",
      "lineHeight",
    ]);
  });

  it("checks lengths", () => {
    expect(
      paths({
        ethiopic: { letterSpacing: "2", wordSpacing: "1vw" },
        latin: { letterSpacing: "1px; color: red", wordSpacing: Number.NaN },
      }),
    ).toEqual([
      "ethiopic.letterSpacing",
      "ethiopic.wordSpacing",
      "latin.letterSpacing",
      "latin.wordSpacing",
    ]);
    expect(
      paths({ letterSpacing: "-0.01em", wordSpacing: { ethiopic: ".1rem", latin: "x" } }),
    ).toEqual(["wordSpacing.latin"]);
    expect(
      paths({
        ethiopic: { underline: { thickness: "-1px", offset: "from-font" } },
        latin: { underline: { thickness: "normal", offset: -0.1 } },
      }),
    ).toEqual([
      "ethiopic.underline.thickness",
      "ethiopic.underline.offset",
      "latin.underline.thickness",
    ]);
    expect(paths({ latin: { underline: { thickness: -0.1 } } })).toEqual([
      "latin.underline.thickness",
    ]);
  });

  it("checks keywords", () => {
    expect(
      paths({
        ethiopic: {
          generic: "Arial",
          wordBreak: "anywhere",
          emphasis: "color",
          synthesis: { weight: "no" },
        },
        headings: { titleAlign: "left" },
        textAlign: "left",
        tabularNumbers: true,
        kerning: "on",
        preset: "",
      }),
    ).toEqual([
      "preset",
      "ethiopic.generic",
      "ethiopic.wordBreak",
      "ethiopic.emphasis",
      "ethiopic.synthesis.weight",
      "headings.titleAlign",
      "textAlign",
      "tabularNumbers",
      "kerning",
    ]);
  });

  it("checks language tags", () => {
    expect(paths({ languages: "am" })).toEqual(["languages"]);
    expect(paths({ languages: ["am", "not a tag", "", 7] })).toEqual([
      "languages[1]",
      "languages[2]",
      "languages[3]",
    ]);
  });

  it("rejects a setting given both at the top level and per script", () => {
    const issues = validateTypographyOptions({
      lineHeight: 1.6,
      letterSpacing: { ethiopic: 0.01 },
      ethiopic: { lineHeight: 1.8, letterSpacing: 0.02 },
    });
    expect(issues).toEqual([
      { path: "lineHeight", message: "is also given as ethiopic.lineHeight; give it once" },
      {
        path: "letterSpacing.ethiopic",
        message: "is also given as ethiopic.letterSpacing; give it once",
      },
    ]);
    // Different scripts don't conflict.
    expect(paths({ lineHeight: { latin: 1.5 }, ethiopic: { lineHeight: 1.8 } })).toEqual([]);
  });
});
