/**
 * Font weight names and their CSS values, as the OpenType `OS/2` table's `usWeightClass` and the
 * "common weight name mapping" of CSS Fonts 4 §2.2 give them.
 */
export const FONT_WEIGHTS = Object.freeze({
  thin: 100,
  extraLight: 200,
  light: 300,
  regular: 400,
  medium: 500,
  semiBold: 600,
  bold: 700,
  extraBold: 800,
  black: 900,
} as const);

export type FontWeightName = keyof typeof FONT_WEIGHTS;

/** True for a CSS `font-weight` number: 1 to 1000 inclusive. */
export function isFontWeight(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 1000;
}
