import { describe, expect, it } from "vitest";

import {
  createFontSizeScale,
  FONT_SIZE_STEPS,
  FONT_WEIGHTS,
  HEADING_LEVELS,
  HEADING_STEPS,
  isFontWeight,
} from "../index.js";
import { formatSpacing, formatUnderline, isSpacingValue, isUnderlineValue } from "./lengths.js";
import { formatNumber } from "./scale.js";

describe("font weights", () => {
  it("name the nine CSS weight steps", () => {
    expect(Object.values(FONT_WEIGHTS)).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900]);
    expect(FONT_WEIGHTS.regular).toBe(400);
    expect(FONT_WEIGHTS.semiBold).toBe(600);
    expect(Object.isFrozen(FONT_WEIGHTS)).toBe(true);
  });

  it("accept any CSS weight from 1 to 1000", () => {
    for (const weight of [1, 350, 1000]) expect(isFontWeight(weight)).toBe(true);
    for (const weight of [0, 1001, Number.NaN, "400", undefined])
      expect(isFontWeight(weight)).toBe(false);
  });
});

describe("font size scale", () => {
  it("multiplies by the ratio at each step", () => {
    expect(createFontSizeScale(1, 1.25)).toEqual({
      xs: "0.64rem",
      sm: "0.8rem",
      base: "1rem",
      lg: "1.25rem",
      xl: "1.5625rem",
      "2xl": "1.9531rem",
      "3xl": "2.4414rem",
      "4xl": "3.0518rem",
    });
    expect(createFontSizeScale(0.875, 1).xs).toBe("0.875rem");
    expect(Object.keys(createFontSizeScale(1, 1.2))).toEqual(FONT_SIZE_STEPS);
  });

  it("maps headings to steps, h6 at body size", () => {
    expect(HEADING_LEVELS.map((level) => HEADING_STEPS[level])).toEqual([
      "4xl",
      "3xl",
      "2xl",
      "xl",
      "lg",
      "base",
    ]);
  });

  it("formats numbers with at most four decimals", () => {
    expect(formatNumber(1.953125)).toBe("1.9531");
    expect(formatNumber(1.8)).toBe("1.8");
    expect(formatNumber(-0.00001)).toBe("0");
    expect(formatNumber(2)).toBe("2");
  });
});

describe("spacing values", () => {
  it("accept numbers, normal and lengths in em, rem, px, ch and ex", () => {
    for (const value of [0, -0.02, 0.1, "normal", "0", "0.02em", ".1rem", "-1px", "2ch", "0.5ex"]) {
      expect(isSpacingValue(value), String(value)).toBe(true);
    }
    for (const value of [
      "2",
      "1vw",
      "1%",
      "em",
      "1 px",
      "1px;",
      Number.NaN,
      Number.POSITIVE_INFINITY,
      null,
    ]) {
      expect(isSpacingValue(value), String(value)).toBe(false);
    }
  });

  it("are written as CSS, zero as normal", () => {
    expect(formatSpacing(0.02)).toBe("0.02em");
    expect(formatSpacing(0)).toBe("normal");
    expect(formatSpacing("0")).toBe("normal");
    expect(formatSpacing("0.0px")).toBe("normal");
    expect(formatSpacing("-0em")).toBe("normal");
    expect(formatSpacing("normal")).toBe("normal");
    expect(formatSpacing("1px")).toBe("1px");
  });

  it("include auto and from-font for underlines", () => {
    expect(isUnderlineValue("auto", false)).toBe(true);
    expect(isUnderlineValue("from-font", true)).toBe(true);
    expect(isUnderlineValue("from-font", false)).toBe(false);
    expect(isUnderlineValue("normal", true)).toBe(false);
    expect(isUnderlineValue("-1px", false)).toBe(true);
    expect(isUnderlineValue("-1px", true)).toBe(false);
    expect(isUnderlineValue(-0.1, true)).toBe(false);
    expect(isUnderlineValue(0.1, true)).toBe(true);
    expect(formatUnderline(0.08)).toBe("0.08em");
    expect(formatUnderline(0)).toBe("0");
    expect(formatUnderline("auto")).toBe("auto");
  });
});
