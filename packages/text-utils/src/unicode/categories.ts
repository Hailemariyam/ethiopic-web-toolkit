import { toCodePoint } from "../internal.js";

/** The 30 Unicode General_Category values (two-letter aliases). */
export type GeneralCategory =
  | "Lu"
  | "Ll"
  | "Lt"
  | "Lm"
  | "Lo"
  | "Mn"
  | "Mc"
  | "Me"
  | "Nd"
  | "Nl"
  | "No"
  | "Pc"
  | "Pd"
  | "Ps"
  | "Pe"
  | "Pi"
  | "Pf"
  | "Po"
  | "Sm"
  | "Sc"
  | "Sk"
  | "So"
  | "Zs"
  | "Zl"
  | "Zp"
  | "Cc"
  | "Cf"
  | "Cs"
  | "Co"
  | "Cn";

const CATEGORIES: readonly GeneralCategory[] = [
  // Most frequent first: the loop stops at the first match. Cn (unassigned) is what's left.
  "Lo",
  "Ll",
  "Lu",
  "Zs",
  "Po",
  "Nd",
  "Mn",
  "Cc",
  "No",
  "So",
  "Lt",
  "Lm",
  "Mc",
  "Me",
  "Nl",
  "Pc",
  "Pd",
  "Ps",
  "Pe",
  "Pi",
  "Pf",
  "Sm",
  "Sc",
  "Sk",
  "Zl",
  "Zp",
  "Cf",
  "Cs",
  "Co",
];

let patterns: readonly (readonly [GeneralCategory, RegExp])[] | undefined;

/**
 * The Unicode General_Category of any character, from the JavaScript engine's Unicode data
 * (so a character newer than the engine's Unicode version reports `Cn`, unassigned).
 *
 * @param character One character (a string of exactly one code point) or a code point number.
 * @returns `undefined` when the input isn't one character.
 *
 * @example
 * getGeneralCategory("ሀ"); // "Lo"
 * getGeneralCategory("፩"); // "No": Ethiopic numerals aren't decimal digits (Nd)
 */
export function getGeneralCategory(character: string | number): GeneralCategory | undefined {
  const codePoint = toCodePoint(character);
  if (codePoint === undefined) return undefined;
  patterns ??= CATEGORIES.map((category) => [category, new RegExp(`^\\p{gc=${category}}$`, "u")]);
  const text = String.fromCodePoint(codePoint);
  for (const [category, pattern] of patterns) {
    if (pattern.test(text)) return category;
  }
  return "Cn";
}
