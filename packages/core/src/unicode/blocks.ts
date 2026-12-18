import type { CodePointRange } from "./ranges.js";
import { isInRanges } from "./ranges.js";

/**
 * Unicode version the tables in this file were taken from. `blocks.test.ts` compares them with
 * the JavaScript engine's own Unicode data (`\p{Script=Ethiopic}`), so a Unicode release that
 * changes the Ethiopic repertoire fails the test suite instead of going unnoticed.
 */
export const UNICODE_VERSION = "17.0";

export type EthiopicBlockId =
  | "ethiopic"
  | "ethiopic-supplement"
  | "ethiopic-extended"
  | "ethiopic-extended-a"
  | "ethiopic-extended-b";

/** A Unicode block that holds Ethiopic characters. */
export interface UnicodeBlock extends CodePointRange {
  readonly id: EthiopicBlockId;
  /** The block's name in the Unicode Character Database (Blocks.txt). */
  readonly name: string;
  /** Unicode version that introduced the block. Fonts older than that can't cover it. */
  readonly since: string;
  /** Number of assigned code points in the block, as of {@link UNICODE_VERSION}. */
  readonly assigned: number;
}

/** The five Unicode blocks that hold Ethiopic characters, in code point order. */
export const ETHIOPIC_BLOCKS: readonly UnicodeBlock[] = Object.freeze([
  block("ethiopic", "Ethiopic", 0x1200, 0x137f, "3.0", 358),
  block("ethiopic-supplement", "Ethiopic Supplement", 0x1380, 0x139f, "4.1", 26),
  block("ethiopic-extended", "Ethiopic Extended", 0x2d80, 0x2ddf, "4.1", 79),
  block("ethiopic-extended-a", "Ethiopic Extended-A", 0xab00, 0xab2f, "6.0", 32),
  block("ethiopic-extended-b", "Ethiopic Extended-B", 0x1e7e0, 0x1e7ff, "14.0", 28),
]);

/**
 * Every assigned code point with the Unicode Script property Ethiopic (523 in Unicode 17.0),
 * as sorted, non-overlapping ranges. The gaps are unassigned code points inside the blocks.
 */
export const ETHIOPIC_RANGES: readonly CodePointRange[] = Object.freeze(
  (
    [
      [0x1200, 0x1248],
      [0x124a, 0x124d],
      [0x1250, 0x1256],
      [0x1258, 0x1258],
      [0x125a, 0x125d],
      [0x1260, 0x1288],
      [0x128a, 0x128d],
      [0x1290, 0x12b0],
      [0x12b2, 0x12b5],
      [0x12b8, 0x12be],
      [0x12c0, 0x12c0],
      [0x12c2, 0x12c5],
      [0x12c8, 0x12d6],
      [0x12d8, 0x1310],
      [0x1312, 0x1315],
      [0x1318, 0x135a],
      [0x135d, 0x137c],
      [0x1380, 0x1399],
      [0x2d80, 0x2d96],
      [0x2da0, 0x2da6],
      [0x2da8, 0x2dae],
      [0x2db0, 0x2db6],
      [0x2db8, 0x2dbe],
      [0x2dc0, 0x2dc6],
      [0x2dc8, 0x2dce],
      [0x2dd0, 0x2dd6],
      [0x2dd8, 0x2dde],
      [0xab01, 0xab06],
      [0xab09, 0xab0e],
      [0xab11, 0xab16],
      [0xab20, 0xab26],
      [0xab28, 0xab2e],
      [0x1e7e0, 0x1e7e6],
      [0x1e7e8, 0x1e7eb],
      [0x1e7ed, 0x1e7ee],
      [0x1e7f0, 0x1e7fe],
    ] as const
  ).map(([start, end]) => Object.freeze({ start, end })),
);

function block(
  id: EthiopicBlockId,
  name: string,
  start: number,
  end: number,
  since: string,
  assigned: number,
): UnicodeBlock {
  return Object.freeze({ id, name, start, end, since, assigned });
}

/**
 * True for an assigned Ethiopic code point: syllables, combining marks, punctuation, numerals
 * and tonal marks. Unassigned code points inside the blocks return false.
 */
export function isEthiopicCodePoint(codePoint: number): boolean {
  return isInRanges(codePoint, ETHIOPIC_RANGES);
}

/** The Ethiopic block containing `codePoint`, assigned or not, or `undefined` outside them. */
export function getEthiopicBlock(codePoint: number): UnicodeBlock | undefined {
  return ETHIOPIC_BLOCKS.find((entry) => codePoint >= entry.start && codePoint <= entry.end);
}
