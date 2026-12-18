import { assertText, booleanOption, checkOptions } from "../internal.js";

export interface SentenceOptions {
  /**
   * Whether a period (.) followed by a space or the end of the text ends a sentence. Off by
   * default: in Ethiopic text the period marks abbreviations such as ዓ.ም. (W3C Ethiopic Layout
   * Requirements), and sentences end with ። instead. Turn it on for text with Latin sentences.
   *
   * @default false
   */
  readonly periodEndsSentence?: boolean;
}

export interface SentenceSegment {
  /** The sentence with the spaces and line breaks after it. */
  readonly text: string;
  /** Offset in the original text, in UTF-16 code units. */
  readonly index: number;
}

/**
 * Sentence-ending punctuation: Ethiopic full stop, question mark and paragraph separator; the
 * question and exclamation marks of modern Ethiopic writing, and ¡, which Ethiopic writing
 * places at the end of a sentence to mark sarcasm (W3C Ethiopic Layout Requirements); and the
 * double forms ‼ ⁇ ⁈ ⁉.
 */
const TERMINATORS = new Set(["።", "፧", "፨", "?", "!", "¡", "‼", "⁇", "⁈", "⁉"]);
/** Closing quotes and brackets that stay with the sentence they end. */
const CLOSING = /^[\p{Pe}\p{Pf}"'»›]$/u;
const SPACE = /^\s$/u;
const LINE_BREAK = new Set(["\n", "\r", "\u0085", "\u2028", "\u2029"]);

/**
 * Splits text into sentences. Joining the segments gives back the original text.
 *
 * A sentence ends after a terminator (። ፧ ፨ ? ! ¡ ‼ ⁇ ⁈ ⁉), after two wordspaces (፡፡, which
 * stand for ።), and at a line break. Closing quotes and brackets after the terminator, and the
 * spaces after that, belong to the sentence that ends.
 *
 * @example
 * segmentSentences("ሰላም ነው። ደህና ነህ?").map((segment) => segment.text);
 * // ["ሰላም ነው። ", "ደህና ነህ?"]
 */
export function segmentSentences(text: string, options?: SentenceOptions): SentenceSegment[] {
  assertText(text);
  checkOptions("Sentence options", options, { periodEndsSentence: booleanOption });
  const periodEnds = options?.periodEndsSentence ?? false;
  const characters = [...text];
  const segments: SentenceSegment[] = [];
  let start = 0;
  let index = 0;

  const endsHere = (position: number): boolean => {
    const character = characters[position] as string;
    if (TERMINATORS.has(character) || LINE_BREAK.has(character)) return true;
    if (character === "፡") {
      // Exactly two wordspaces: the second one ends the sentence.
      return (
        characters[position - 1] === "፡" &&
        characters[position - 2] !== "፡" &&
        characters[position + 1] !== "፡"
      );
    }
    if (character === "." && periodEnds) {
      const next = characters[position + 1];
      return next === undefined || SPACE.test(next);
    }
    return false;
  };

  let position = 0;
  while (position < characters.length) {
    if (!endsHere(position)) {
      position++;
      continue;
    }
    position++;
    // Further terminators (?!, ።።), closing quotes and brackets, then spaces and line breaks.
    while (
      position < characters.length &&
      (TERMINATORS.has(characters[position] as string) ||
        CLOSING.test(characters[position] as string))
    )
      position++;
    while (position < characters.length && SPACE.test(characters[position] as string)) position++;
    const sentence = characters.slice(start, position).join("");
    segments.push(Object.freeze({ text: sentence, index }));
    index += sentence.length;
    start = position;
  }
  if (start < characters.length) {
    segments.push(Object.freeze({ text: characters.slice(start).join(""), index }));
  }
  return segments;
}

/**
 * The sentences of `text`, without the spaces around them, and without empty ones.
 *
 * @example
 * splitSentences("ሰላም ነው። ደህና ነህ?"); // ["ሰላም ነው።", "ደህና ነህ?"]
 */
export function splitSentences(text: string, options?: SentenceOptions): string[] {
  return segmentSentences(text, options)
    .map((segment) => segment.text.trim())
    .filter((sentence) => sentence !== "");
}
