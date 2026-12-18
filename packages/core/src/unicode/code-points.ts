/** The largest Unicode code point, U+10FFFF. */
export const MAX_CODE_POINT = 0x10ffff;

/** True for an integer from 0 to U+10FFFF. */
export function isCodePoint(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_CODE_POINT;
}

/**
 * Splits text into code points, not UTF-16 code units, so characters outside the Basic
 * Multilingual Plane (such as Ethiopic Extended-B, U+1E7E0–U+1E7FF) count as one.
 * Lone surrogates are returned as their own surrogate values.
 */
export function toCodePoints(text: string): number[] {
  const codePoints: number[] = [];
  for (const character of text) codePoints.push(character.codePointAt(0) as number);
  return codePoints;
}

/** Number of code points in `text` (`"ሀ".length` is 1, but `"𞟠".length` is 2 and this returns 1). */
export function codePointLength(text: string): number {
  let length = 0;
  for (const _character of text) length++;
  return length;
}

/**
 * Formats a code point in the Unicode convention: `U+` and at least four uppercase hex digits.
 *
 * @example formatCodePoint(0x1200) // "U+1200"
 * @throws RangeError when `codePoint` is not an integer from 0 to U+10FFFF.
 */
export function formatCodePoint(codePoint: number): string {
  if (!isCodePoint(codePoint)) {
    throw new RangeError(`Not a Unicode code point: ${String(codePoint)}`);
  }
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

const CODE_POINT_NOTATION = /^(?:U\+|0x)?([0-9a-f]{1,6})$/i;

/**
 * Parses `U+1200`, `1200` or `0x1200` (any letter case) into a code point.
 * Returns `undefined` for anything else, including values above U+10FFFF.
 */
export function parseCodePoint(value: string): number | undefined {
  const match = CODE_POINT_NOTATION.exec(value.trim());
  if (!match) return undefined;
  const codePoint = Number.parseInt(match[1] as string, 16);
  return isCodePoint(codePoint) ? codePoint : undefined;
}
