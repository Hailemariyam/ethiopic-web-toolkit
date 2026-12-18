import { isEthiopicCodePoint } from "@ethiopic/core";
import { assertText } from "../internal.js";

/**
 * - `word`: letters, with any marks and numerals attached (ሰላም, በ2026, ዓ.ም.).
 * - `number`: numerals only (፲፱፻፹፬, 2026, 3.5, 1,000).
 * - `separator`: everything between words: spaces, wordspaces (፡), punctuation, symbols.
 */
export type WordSegmentKind = "word" | "number" | "separator";

export interface WordSegment {
  readonly text: string;
  /** Offset in the original text, in UTF-16 code units. */
  readonly index: number;
  readonly kind: WordSegmentKind;
}

const WORD_CHARACTER = /^[\p{L}\p{M}\p{N}\p{Pc}]$/u;
const LETTER = /^[\p{L}\p{M}]$/u;
const DIGIT = /^\p{Nd}$/u;

const isWordCharacter = (character: string | undefined): boolean =>
  character !== undefined && WORD_CHARACTER.test(character);
const isLetter = (character: string | undefined): boolean =>
  character !== undefined && LETTER.test(character);
const isDigit = (character: string | undefined): boolean =>
  character !== undefined && DIGIT.test(character);
const isEthiopicLetter = (character: string | undefined): boolean =>
  isLetter(character) && isEthiopicCodePoint((character as string).codePointAt(0) as number);

/**
 * Whether the punctuation `joiner` between `before` and `after` keeps them in one word. The
 * rules follow Unicode word boundaries (UAX #29) for apostrophes, periods and digit separators,
 * and W3C's Ethiopic Layout Requirements for Ethiopic abbreviations, which use "/" (ዶ/ር, ት/ቤት)
 * or "." (ዓ.ም.).
 */
function joins(before: string | undefined, joiner: string, after: string | undefined): boolean {
  switch (joiner) {
    case "'":
    case "’":
      return isLetter(before) && isLetter(after);
    case ".":
      return (isLetter(before) && isLetter(after)) || (isDigit(before) && isDigit(after));
    case ",":
      return isDigit(before) && isDigit(after);
    case "/":
      return isEthiopicLetter(before) && isEthiopicLetter(after);
    default:
      return false;
  }
}

/**
 * Splits text into words, numbers and the separators between them. Joining the segments gives
 * back the original text.
 *
 * Unlike `Intl.Segmenter`, it keeps a number written in Ethiopic numerals together (፲፱፻፹፬ is
 * one number, not five segments) and keeps Ethiopic abbreviations whole (ዓ.ም., ዶ/ር). The
 * Ethiopic wordspace ፡ separates words, as a space does.
 *
 * @example
 * segmentWords("ሰላም፡ዓለም።").map((segment) => segment.text); // ["ሰላም", "፡", "ዓለም", "።"]
 */
export function segmentWords(text: string): WordSegment[] {
  assertText(text);
  const characters = [...text];
  const segments: WordSegment[] = [];
  let index = 0;
  let position = 0;
  while (position < characters.length) {
    const start = position;
    const inWord = isWordCharacter(characters[position]);
    if (inWord) {
      let hasLetter = false;
      let hasPeriod = false;
      while (position < characters.length) {
        const character = characters[position] as string;
        if (isWordCharacter(character)) {
          if (isLetter(character)) hasLetter = true;
          position++;
        } else if (joins(characters[position - 1], character, characters[position + 1])) {
          if (character === ".") hasPeriod = true;
          position++;
        } else {
          break;
        }
      }
      // An abbreviation with internal periods keeps its final period: ዓ.ም.
      if (
        hasPeriod &&
        hasLetter &&
        characters[position] === "." &&
        isLetter(characters[position - 1])
      ) {
        position++;
      }
      const word = characters.slice(start, position).join("");
      segments.push(Object.freeze({ text: word, index, kind: hasLetter ? "word" : "number" }));
      index += word.length;
    } else {
      while (position < characters.length && !isWordCharacter(characters[position])) position++;
      const separator = characters.slice(start, position).join("");
      segments.push(Object.freeze({ text: separator, index, kind: "separator" }));
      index += separator.length;
    }
  }
  return segments;
}

/**
 * The words and numbers of `text`, without separators.
 *
 * @example
 * splitWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // ["ሰላም", "ዓለም", "በ፲፱፻፹፬", "ዓ.ም."]
 */
export function splitWords(text: string): string[] {
  return segmentWords(text)
    .filter((segment) => segment.kind !== "separator")
    .map((segment) => segment.text);
}

/** The number of words and numbers in `text`. */
export function countWords(text: string): number {
  return splitWords(text).length;
}
