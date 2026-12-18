import { isEthiopicCodePoint } from "@ethiopic/core";
import { assertText, toCodePoint } from "../internal.js";

/**
 * Characters shared by every script (spaces, digits, most punctuation and symbols: Unicode
 * Script=Common) and combining marks that take the script of their base (Script=Inherited).
 */
const SHARED = /^[\p{Script=Common}\p{Script=Inherited}]$/u;

/** True for one assigned Ethiopic character (syllable, mark, punctuation or numeral). */
export function isEthiopicCharacter(character: string | number): boolean {
  const codePoint = toCodePoint(character);
  return codePoint !== undefined && isEthiopicCodePoint(codePoint);
}

/**
 * True if `text` contains at least one Ethiopic character.
 *
 * @example
 * containsEthiopic("Hello ሰላም"); // true
 * containsEthiopic("Hello"); // false
 */
export function containsEthiopic(text: string): boolean {
  assertText(text);
  for (const character of text) {
    if (isEthiopicCodePoint(character.codePointAt(0) as number)) return true;
  }
  return false;
}

/**
 * True if `text` is written in Ethiopic: it contains at least one Ethiopic character, and every
 * other character is shared by all scripts (spaces, digits, common punctuation and symbols).
 * Letters of any other script, unassigned code points and lone surrogates make it false.
 *
 * @example
 * isEthiopic("ሰላም 2026!"); // true
 * isEthiopic("ሰላም hello"); // false
 * isEthiopic("2026"); // false: nothing Ethiopic
 */
export function isEthiopic(text: string): boolean {
  assertText(text);
  let found = false;
  for (const character of text) {
    if (isEthiopicCodePoint(character.codePointAt(0) as number)) found = true;
    else if (!SHARED.test(character)) return false;
  }
  return found;
}

/**
 * The Ethiopic characters of `text`, in order, repeats included. For the distinct characters,
 * use `[...new Set(getEthiopicCharacters(text))]`.
 *
 * @example
 * getEthiopicCharacters("ሰላም, world።"); // ["ሰ", "ላ", "ም", "።"]
 */
export function getEthiopicCharacters(text: string): string[] {
  assertText(text);
  const found: string[] = [];
  for (const character of text) {
    if (isEthiopicCodePoint(character.codePointAt(0) as number)) found.push(character);
  }
  return found;
}

/** The number of Ethiopic characters (code points) in `text`. */
export function countEthiopicCharacters(text: string): number {
  return getEthiopicCharacters(text).length;
}
