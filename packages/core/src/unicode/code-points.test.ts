import { describe, expect, it } from "vitest";
import {
  codePointLength,
  formatCodePoint,
  isCodePoint,
  MAX_CODE_POINT,
  parseCodePoint,
  toCodePoints,
} from "./code-points.js";
import { countCodePoints, isInRanges } from "./ranges.js";

describe("code points", () => {
  it("splits text into code points, counting astral characters once", () => {
    expect(toCodePoints("ኢትዮጵያ")).toEqual([0x12a2, 0x1275, 0x12ee, 0x1335, 0x12eb]);
    expect(toCodePoints("\u{1e7e0}a")).toEqual([0x1e7e0, 0x61]);
    expect(toCodePoints("")).toEqual([]);
    expect(codePointLength("\u{1e7e0}ሀ")).toBe(2);
    expect("\u{1e7e0}ሀ".length).toBe(3);
  });

  it("keeps lone surrogates as their own values", () => {
    expect(toCodePoints("\ud800")).toEqual([0xd800]);
  });

  it("formats code points in U+ notation", () => {
    expect(formatCodePoint(0x1200)).toBe("U+1200");
    expect(formatCodePoint(0x41)).toBe("U+0041");
    expect(formatCodePoint(0x1e7e0)).toBe("U+1E7E0");
    expect(formatCodePoint(MAX_CODE_POINT)).toBe("U+10FFFF");
    expect(() => formatCodePoint(-1)).toThrow(RangeError);
    expect(() => formatCodePoint(0x110000)).toThrow(RangeError);
    expect(() => formatCodePoint(1.5)).toThrow("Not a Unicode code point: 1.5");
  });

  it("parses U+, 0x and bare hex notation", () => {
    expect(parseCodePoint("U+1200")).toBe(0x1200);
    expect(parseCodePoint("u+12a0")).toBe(0x12a0);
    expect(parseCodePoint("0x1E7E0")).toBe(0x1e7e0);
    expect(parseCodePoint(" 1361 ")).toBe(0x1361);
    expect(parseCodePoint("U+110000")).toBeUndefined();
    expect(parseCodePoint("U+")).toBeUndefined();
    expect(parseCodePoint("ሀ")).toBeUndefined();
    expect(parseCodePoint("U+1234567")).toBeUndefined();
  });

  it("recognises code point values", () => {
    expect(isCodePoint(0)).toBe(true);
    expect(isCodePoint(MAX_CODE_POINT)).toBe(true);
    expect(isCodePoint(MAX_CODE_POINT + 1)).toBe(false);
    expect(isCodePoint(-1)).toBe(false);
    expect(isCodePoint("0x41")).toBe(false);
    expect(isCodePoint(Number.NaN)).toBe(false);
  });
});

describe("ranges", () => {
  const ranges = [
    { start: 10, end: 20 },
    { start: 30, end: 30 },
    { start: 40, end: 50 },
  ];

  it("finds code points by binary search", () => {
    for (const inside of [10, 15, 20, 30, 40, 50]) expect(isInRanges(inside, ranges)).toBe(true);
    for (const outside of [0, 9, 21, 29, 31, 51]) expect(isInRanges(outside, ranges)).toBe(false);
    expect(isInRanges(5, [])).toBe(false);
  });

  it("counts covered code points", () => {
    expect(countCodePoints(ranges)).toBe(11 + 1 + 11);
    expect(countCodePoints([])).toBe(0);
  });
});
