import { isEthiopicCodePoint } from "@ethiopic/core";
import { toCodePoint } from "../internal.js";

/**
 * The Unicode Standard (§19.1) defines U+1200–U+1357 as a matrix of 43 consonant series
 * crossed with 8 vowels: each series takes 8 code points, one per vowel order, and orders a
 * series lacks are left unassigned. Labialized series (ቈ ቊ ቋ ቌ ቍ) are series of their own.
 */
const MATRIX_START = 0x1200;
const MATRIX_END = 0x1357;

/**
 * Vowel order of a syllable in the traditional arrangement. In Unicode names the orders end in
 * A, U, I, AA, EE, E and O; the 8th order is a -WA or -OA form.
 *
 * | Order | ሰ series | Name   |
 * | ----- | -------- | ------ |
 * | 1     | ሰ        | SA     |
 * | 2     | ሱ        | SU     |
 * | 3     | ሲ        | SI     |
 * | 4     | ሳ        | SAA    |
 * | 5     | ሴ        | SEE    |
 * | 6     | ስ        | SE     |
 * | 7     | ሶ        | SO     |
 * | 8     | ሷ        | SWA    |
 */
export type SyllableOrder = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

function matrixCodePoint(character: string | number): number | undefined {
  const codePoint = toCodePoint(character);
  if (codePoint === undefined || codePoint < MATRIX_START || codePoint > MATRIX_END)
    return undefined;
  return isEthiopicCodePoint(codePoint) ? codePoint : undefined;
}

/**
 * The vowel order (1–8) of a syllable in the main matrix, U+1200–U+1357: the Ethiopic
 * syllabary of Ge'ez, Amharic and Tigrinya. Syllables in the extension blocks are arranged per
 * language rather than as one matrix, and return `undefined`, as does anything that isn't a
 * syllable.
 *
 * @example
 * getSyllableOrder("ስ"); // 6
 * getSyllableOrder("ቋ"); // 4: the 4th order of the labialized ቈ series
 */
export function getSyllableOrder(character: string | number): SyllableOrder | undefined {
  const codePoint = matrixCodePoint(character);
  return codePoint === undefined
    ? undefined
    : ((((codePoint - MATRIX_START) % 8) + 1) as SyllableOrder);
}

/**
 * The consonant series of a syllable in the main matrix: 8 entries, one per vowel order, with
 * `undefined` where the series has no syllable of that order.
 *
 * @example
 * getSyllableSeries("ሳ"); // ["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"]
 * getSyllableSeries("ቋ"); // ["ቈ", undefined, "ቊ", "ቋ", "ቌ", "ቍ", undefined, undefined]
 */
export function getSyllableSeries(
  character: string | number,
): readonly (string | undefined)[] | undefined {
  const codePoint = matrixCodePoint(character);
  if (codePoint === undefined) return undefined;
  const first = codePoint - ((codePoint - MATRIX_START) % 8);
  return Object.freeze(
    Array.from({ length: 8 }, (_, offset) =>
      isEthiopicCodePoint(first + offset) ? String.fromCodePoint(first + offset) : undefined,
    ),
  );
}

/**
 * The syllable of the same consonant series with another vowel order, or `undefined` if the
 * series has no such syllable or the input isn't a syllable of the main matrix.
 *
 * @example
 * toSyllableOrder("ሰ", 6); // "ስ"
 * toSyllableOrder("ቈ", 2); // undefined: the labialized series has no 2nd order
 */
export function toSyllableOrder(
  character: string | number,
  order: SyllableOrder,
): string | undefined {
  if (!Number.isInteger(order) || order < 1 || order > 8) return undefined;
  return getSyllableSeries(character)?.[order - 1];
}
