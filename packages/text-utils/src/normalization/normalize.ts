import { assertText, booleanOption, checkOptions, oneOfOption } from "../internal.js";

export interface NormalizeEthiopicOptions {
  /**
   * Unicode normalization form. Both are canonical, so they never change what the text means.
   * The compatibility forms (NFKC, NFKD) are not offered: they fold distinctions such as
   * superscripts and ligatures, which a lossless normalization must keep.
   *
   * @default "NFC"
   */
  readonly form?: "NFC" | "NFD";
  /**
   * Replace every pair of Ethiopic wordspaces (፡፡) with an Ethiopic full stop (።), as W3C's
   * Ethiopic Layout Requirements (§2.3.7) describe: two wordspaces "must be interpreted as" a
   * full stop. Only pairs are replaced: a single ፡ and runs of three or more are kept.
   *
   * @default false
   */
  readonly repairFullStops?: boolean;
}

/** A run of wordspaces. Only runs of exactly two are full stops. */
const WORDSPACE_RUN = /፡+/g;

/**
 * Replaces each pair of Ethiopic wordspaces (፡፡), a common way of typing the full stop, with
 * ETHIOPIC FULL STOP (።). W3C Ethiopic Layout Requirements §2.3.7.
 *
 * @example
 * repairFullStops("ሰላም፡፡"); // "ሰላም።"
 */
export function repairFullStops(text: string): string {
  assertText(text);
  return text.replace(WORDSPACE_RUN, (run) => (run.length === 2 ? "።" : run));
}

/**
 * Normalizes text without losing information: Unicode canonical normalization (NFC by default),
 * plus, on request, full stops typed as two wordspaces.
 *
 * Ethiopic syllables have no decompositions, so normalization never changes them, and this
 * function never merges distinct syllables: ሀ, ሐ and ኀ (or ሰ and ሠ, አ and ዐ, ጸ and ፀ) stay
 * as written. They sound alike in Amharic, but they are different letters with different
 * spellings, and other languages pronounce them differently. Folding them is a decision for a
 * search index, not for stored text.
 *
 * @example
 * normalizeEthiopic("ሰላም፡፡", { repairFullStops: true }); // "ሰላም።"
 * normalizeEthiopic("café"); // "café", composed (NFC)
 */
export function normalizeEthiopic(text: string, options?: NormalizeEthiopicOptions): string {
  assertText(text);
  checkOptions("Normalization options", options, {
    form: oneOfOption(["NFC", "NFD"]),
    repairFullStops: booleanOption,
  });
  const normalized = text.normalize(options?.form ?? "NFC");
  return options?.repairFullStops ? repairFullStops(normalized) : normalized;
}
