import { describeValue, EthiopicError } from "@ethiopic/core";
import { assertText, checkOptions, stringOption } from "../internal.js";

// A user-perceived character (grapheme cluster, UAX #29) can be more than one code point: a
// syllable with a combining mark (ሰ፟), an emoji sequence, a letter with accents. Cutting text
// between those code points corrupts it, so these helpers count and cut by grapheme.

let segmenter: Intl.Segmenter | undefined;

/** Used where `Intl.Segmenter` is missing: a character and the combining marks and joiners after it. */
const FALLBACK =
  /\r\n|(?:(?!\p{M}|\u200c|\u200d|[\ufe00-\ufe0f])[\s\S])(?:\p{M}|\u200c|\u200d|[\ufe00-\ufe0f])*|(?:\p{M}|\u200c|\u200d|[\ufe00-\ufe0f])+/gu;

/**
 * Splits text into user-perceived characters (grapheme clusters). Uses `Intl.Segmenter` where
 * the platform has it, and otherwise keeps each character together with the combining marks
 * after it, which covers Ethiopic text.
 *
 * @example
 * splitGraphemes("ሰ፟ላም"); // ["ሰ፟", "ላ", "ም"]
 */
export function splitGraphemes(text: string): string[] {
  assertText(text);
  if (typeof Intl.Segmenter !== "function") return text.match(FALLBACK) ?? [];
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(segmenter.segment(text), (segment) => segment.segment);
}

/** The number of user-perceived characters in `text`. */
export function countGraphemes(text: string): number {
  return splitGraphemes(text).length;
}

function assertCount(value: unknown, name: string): asserts value is number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `${name} must be an integer, got ${describeValue(value)}.`,
    );
  }
}

/**
 * Like `String.prototype.slice`, counting user-perceived characters. Negative positions count
 * from the end.
 *
 * @example
 * sliceGraphemes("ሰ፟ላም", 0, 1); // "ሰ፟"
 */
export function sliceGraphemes(text: string, start: number, end?: number): string {
  assertCount(start, "start");
  if (end !== undefined) assertCount(end, "end");
  return splitGraphemes(text).slice(start, end).join("");
}

export interface TruncateOptions {
  /**
   * Appended when the text is cut. It counts toward `maxLength`.
   *
   * @default "…"
   */
  readonly ellipsis?: string;
}

const TRAILING_SEPARATORS = /[\s፡]+$/u;

/**
 * Shortens text to at most `maxLength` user-perceived characters, never cutting a syllable from
 * its combining marks. When it cuts, it drops spaces and wordspaces (፡) before the ellipsis.
 *
 * @example
 * truncateText("ሰላም፡ዓለም", 5); // "ሰላም…"
 */
export function truncateText(text: string, maxLength: number, options?: TruncateOptions): string {
  assertText(text);
  assertCount(maxLength, "maxLength");
  checkOptions("Truncate options", options, { ellipsis: stringOption });
  if (maxLength < 0) {
    throw new EthiopicError("INVALID_VALUE", `maxLength must not be negative, got ${maxLength}.`);
  }
  const graphemes = splitGraphemes(text);
  if (graphemes.length <= maxLength) return text;
  const ellipsis = options?.ellipsis ?? "…";
  const keep = Math.max(0, maxLength - countGraphemes(ellipsis));
  const kept = graphemes.slice(0, keep).join("").replace(TRAILING_SEPARATORS, "");
  return splitGraphemes(`${kept}${ellipsis}`).slice(0, maxLength).join("");
}
