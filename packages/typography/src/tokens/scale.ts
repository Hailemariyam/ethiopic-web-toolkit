import type { FontSizeStep, HeadingLevel } from "../types.js";

/** Steps of the font size scale, smallest first, with their power of the ratio. */
export const FONT_SIZE_STEPS: readonly FontSizeStep[] = Object.freeze([
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
]);

const EXPONENT: Readonly<Record<FontSizeStep, number>> = {
  xs: -2,
  sm: -1,
  base: 0,
  lg: 1,
  xl: 2,
  "2xl": 3,
  "3xl": 4,
  "4xl": 5,
};

export const HEADING_LEVELS: readonly HeadingLevel[] = Object.freeze([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

/** The step each heading uses: h6 is body size, so no heading is smaller than the text. */
export const HEADING_STEPS: Readonly<Record<HeadingLevel, FontSizeStep>> = Object.freeze({
  h1: "4xl",
  h2: "3xl",
  h3: "2xl",
  h4: "xl",
  h5: "lg",
  h6: "base",
});

/** Formats a number for CSS with at most four decimals: `1.953125` → `1.9531`. */
export function formatNumber(value: number): string {
  const rounded = Math.round(value * 10_000) / 10_000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/**
 * A modular scale: each step is `ratio` times the one before, with `base` (rem) at `base`.
 *
 * @example createFontSizeScale(1, 1.25).xl // "1.5625rem"
 */
export function createFontSizeScale(
  base: number,
  ratio: number,
): Readonly<Record<FontSizeStep, string>> {
  const steps = {} as Record<FontSizeStep, string>;
  for (const step of FONT_SIZE_STEPS) {
    steps[step] = `${formatNumber(base * ratio ** EXPONENT[step])}rem`;
  }
  return Object.freeze(steps);
}
