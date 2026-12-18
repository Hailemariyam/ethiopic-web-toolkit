import type { EthiopicBlockId } from "@ethiopic/core";
import { getEthiopicBlock, isEthiopicCodePoint } from "@ethiopic/core";
import { toCodePoint } from "../internal.js";
import { UCD_CATEGORIES, UCD_CHART_GROUPS, UCD_NAMES, UCD_RANGES } from "./data.generated.js";
import { getSyllableOrder } from "./syllables.js";
import type { SyllableOrder } from "./syllables.js";

/**
 * What an Ethiopic character is, from its Unicode General_Category and code chart group:
 *
 * - `syllable`: a letter of the syllabary, such as ሰ (Lo).
 * - `combining-mark`: U+135D–U+135F, written over the syllable before it (Mn).
 * - `punctuation`: ፠ ፡ ። ፣ ፤ ፥ ፦ ፧ ፨ (Po).
 * - `digit`: ፩–፱, the numerals 1–9 (No).
 * - `number`: ፲–፺, ፻ and ፼, the numerals 10–90, 100 and 10,000 (No).
 * - `tonal-mark`: U+1390–U+1399, tonal marks for a multiline scored layout (So).
 */
export type EthiopicCharacterKind =
  "syllable" | "combining-mark" | "punctuation" | "digit" | "number" | "tonal-mark";

/** Unicode General_Category values that Ethiopic characters have. */
export type EthiopicGeneralCategory = "Lo" | "Mn" | "Po" | "No" | "So";

/** Everything the Unicode Character Database says about one Ethiopic character. */
export interface EthiopicCharacterInfo {
  readonly character: string;
  readonly codePoint: number;
  /** The Unicode character name, such as `ETHIOPIC SYLLABLE SA`. */
  readonly name: string;
  readonly generalCategory: EthiopicGeneralCategory;
  readonly kind: EthiopicCharacterKind;
  readonly block: EthiopicBlockId;
  /**
   * The code chart subheading the character is listed under, such as `Punctuation` or
   * `Syllables for Blin`. Groups in the extension blocks name the languages they were encoded
   * for; other languages may use the same characters.
   */
  readonly chartGroup: string;
  /** Numeric_Value, for the numerals only (`digit` and `number`). */
  readonly numericValue?: number;
  /** Vowel order 1–8, for syllables of the main matrix (U+1200–U+1357) only. See {@link getSyllableOrder}. */
  readonly order?: SyllableOrder;
}

let names: Map<number, string> | undefined;

function nameTable(): Map<number, string> {
  if (names) return names;
  const entries = UCD_NAMES.split("|");
  const table = new Map<number, string>();
  let index = 0;
  for (const [start, end] of UCD_RANGES) {
    for (let codePoint = start; codePoint <= end; codePoint++) {
      const entry = entries[index++] as string;
      table.set(
        codePoint,
        entry.startsWith("!") ? `ETHIOPIC ${entry.slice(1)}` : `ETHIOPIC SYLLABLE ${entry}`,
      );
    }
  }
  names = table;
  return table;
}

function categoryOf(codePoint: number): EthiopicGeneralCategory {
  for (const [start, end, category] of UCD_CATEGORIES) {
    if (codePoint >= start && codePoint <= end) return category as EthiopicGeneralCategory;
  }
  return "Lo";
}

const KINDS: Readonly<Record<EthiopicGeneralCategory, EthiopicCharacterKind>> = {
  Lo: "syllable",
  Mn: "combining-mark",
  Po: "punctuation",
  No: "number",
  So: "tonal-mark",
};

/** U+1369–U+1371 are the digits 1–9; the other numerals are tens, hundred and ten thousand. */
const LAST_DIGIT = 0x1371;

function kindOf(codePoint: number): EthiopicCharacterKind | undefined {
  if (!isEthiopicCodePoint(codePoint)) return undefined;
  const kind = KINDS[categoryOf(codePoint)];
  return kind === "number" && codePoint <= LAST_DIGIT ? "digit" : kind;
}

function chartGroupOf(codePoint: number): string {
  let group = "";
  for (const [start, name] of UCD_CHART_GROUPS) {
    if (start > codePoint) break;
    group = name;
  }
  return group;
}

const NUMERAL_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 10000];

/**
 * The value of one Ethiopic numeral character (፩ is 1, ፲ is 10, ፻ is 100, ፼ is 10,000), or
 * `undefined` for anything else. To read a whole number, use `parseEthiopicNumber`.
 */
export function getEthiopicNumeralValue(character: string | number): number | undefined {
  const codePoint = toCodePoint(character);
  if (codePoint === undefined || codePoint < 0x1369 || codePoint > 0x137c) return undefined;
  return NUMERAL_VALUES[codePoint - 0x1369];
}

/**
 * Describes an Ethiopic character: its name, category, block and chart group, and its value
 * or vowel order where it has one.
 *
 * @param character One character (a string of exactly one code point) or a code point number.
 * @returns `undefined` when the input isn't one assigned Ethiopic character.
 *
 * @example
 * getEthiopicCharacterInfo("ሷ");
 * // { character: "ሷ", codePoint: 0x1237, name: "ETHIOPIC SYLLABLE SWA", generalCategory: "Lo",
 * //   kind: "syllable", block: "ethiopic", chartGroup: "Syllables", order: 8 }
 */
export function getEthiopicCharacterInfo(
  character: string | number,
): EthiopicCharacterInfo | undefined {
  const codePoint = toCodePoint(character);
  if (codePoint === undefined) return undefined;
  const kind = kindOf(codePoint);
  if (kind === undefined) return undefined;
  const numericValue = getEthiopicNumeralValue(codePoint);
  const order = getSyllableOrder(codePoint);
  return Object.freeze({
    character: String.fromCodePoint(codePoint),
    codePoint,
    name: nameTable().get(codePoint) as string,
    generalCategory: categoryOf(codePoint),
    kind,
    block: (getEthiopicBlock(codePoint) as { id: EthiopicBlockId }).id,
    chartGroup: chartGroupOf(codePoint),
    ...(numericValue === undefined ? {} : { numericValue }),
    ...(order === undefined ? {} : { order }),
  });
}

/** The kind of an Ethiopic character, or `undefined` if the input isn't one. */
export function getEthiopicCharacterKind(
  character: string | number,
): EthiopicCharacterKind | undefined {
  const codePoint = toCodePoint(character);
  return codePoint === undefined ? undefined : kindOf(codePoint);
}

/** True for one Ethiopic syllable (letter), such as ሀ or ⶀ. */
export function isEthiopicSyllable(character: string | number): boolean {
  return getEthiopicCharacterKind(character) === "syllable";
}

/** True for one Ethiopic punctuation mark: ፠ ፡ ። ፣ ፤ ፥ ፦ ፧ ፨. */
export function isEthiopicPunctuation(character: string | number): boolean {
  return getEthiopicCharacterKind(character) === "punctuation";
}

/** True for one Ethiopic numeral character, ፩ to ፼. */
export function isEthiopicNumeral(character: string | number): boolean {
  return getEthiopicNumeralValue(character) !== undefined;
}

/** True for one of the Ethiopic combining marks, U+135D–U+135F. */
export function isEthiopicCombiningMark(character: string | number): boolean {
  return getEthiopicCharacterKind(character) === "combining-mark";
}

/** True for one of the Ethiopic tonal marks, U+1390–U+1399. */
export function isEthiopicTonalMark(character: string | number): boolean {
  return getEthiopicCharacterKind(character) === "tonal-mark";
}
