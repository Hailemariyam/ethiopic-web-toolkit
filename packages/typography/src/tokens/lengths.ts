import type { SpacingValue } from "../types.js";
import { formatNumber } from "./scale.js";

const LENGTH = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:em|rem|px|ch|ex)$/;

/** True for a spacing value: a finite number (em), `normal`, `0` or a length in em, rem, px, ch or ex. */
export function isSpacingValue(value: unknown): value is SpacingValue {
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value === "string" && (value === "normal" || value === "0" || LENGTH.test(value));
}

/** Writes a spacing value as CSS: numbers become em and zero becomes `normal`. */
export function formatSpacing(value: SpacingValue): string {
  if (typeof value === "number") return value === 0 ? "normal" : `${formatNumber(value)}em`;
  return value !== "normal" && Number.parseFloat(value) === 0 ? "normal" : value;
}

/**
 * True for an underline value: `auto` or a length (a number is em). A thickness may also be
 * `from-font` but not negative.
 */
export function isUnderlineValue(value: unknown, thickness: boolean): value is SpacingValue {
  if (value === "auto" || (thickness && value === "from-font")) return true;
  if (value === "normal" || !isSpacingValue(value)) return false;
  return !thickness || (typeof value === "number" ? value >= 0 : !value.startsWith("-"));
}

/** Writes an underline value as CSS: numbers become em; `auto` and `from-font` stay. */
export function formatUnderline(value: SpacingValue): string {
  if (typeof value === "number") return value === 0 ? "0" : `${formatNumber(value)}em`;
  return value;
}
