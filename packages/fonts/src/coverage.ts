import type { CodePointRange } from "@ethiopic/core";
import {
  countCodePoints,
  ETHIOPIC_BLOCKS,
  ETHIOPIC_RANGES,
  isInRanges,
  toCodePoints,
} from "@ethiopic/core";
import { mergeRanges, toRanges } from "./inspect/tables.js";
import type { EthiopicCoverage } from "./types.js";

/** Code points shared by every set: a character is usable only if every style has it. */
export function intersectRanges(sets: readonly (readonly CodePointRange[])[]): CodePointRange[] {
  const [first, ...rest] = sets;
  if (!first) return [];
  let result = [...first];
  for (const other of rest) {
    const next: CodePointRange[] = [];
    let i = 0;
    let j = 0;
    while (i < result.length && j < other.length) {
      const a = result[i] as CodePointRange;
      const b = other[j] as CodePointRange;
      const start = Math.max(a.start, b.start);
      const end = Math.min(a.end, b.end);
      if (start <= end) next.push({ start, end });
      if (a.end < b.end) i++;
      else j++;
    }
    result = next;
  }
  return result;
}

/** Code points in `ranges` that are not in `remove`. Both lists must be sorted and disjoint. */
export function subtractRanges(
  ranges: readonly CodePointRange[],
  remove: readonly CodePointRange[],
): CodePointRange[] {
  const result: CodePointRange[] = [];
  for (const range of ranges) {
    let start = range.start;
    for (const cut of remove) {
      if (cut.end < start || cut.start > range.end) continue;
      if (cut.start > start) result.push({ start, end: cut.start - 1 });
      start = cut.end + 1;
      if (start > range.end) break;
    }
    if (start <= range.end) result.push({ start, end: range.end });
  }
  return result;
}

/**
 * Measures how much of Unicode's Ethiopic repertoire a font covers, from the code points it
 * maps (`inspectFont(...).codePoints`).
 */
export function measureEthiopicCoverage(codePoints: readonly CodePointRange[]): EthiopicCoverage {
  const mapped = mergeRanges(codePoints);
  const covered = intersectRanges([mapped, ETHIOPIC_RANGES]);
  const blockRanges = ETHIOPIC_BLOCKS.map((block) => ({ start: block.start, end: block.end }));
  const unassigned = subtractRanges(intersectRanges([mapped, blockRanges]), ETHIOPIC_RANGES);

  return {
    covered: countCodePoints(covered),
    total: countCodePoints(ETHIOPIC_RANGES),
    blocks: ETHIOPIC_BLOCKS.map((block) => ({
      block: block.id,
      covered: countCodePoints(
        intersectRanges([covered, [{ start: block.start, end: block.end }]]),
      ),
      assigned: block.assigned,
    })),
    missing: subtractRanges(ETHIOPIC_RANGES, covered),
    unassignedMapped: countCodePoints(unassigned),
  };
}

/** True when the coverage includes every assigned Ethiopic code point. */
export function hasFullEthiopicCoverage(coverage: EthiopicCoverage): boolean {
  return coverage.covered === coverage.total;
}

/**
 * Parses an exemplar character list in CLDR notation: characters separated by spaces, with
 * `a-b` for an inclusive range (`"ሀ-ሆ ለ"`).
 */
export function parseExemplarCharacters(list: string): CodePointRange[] {
  const codePoints: number[] = [];
  for (const token of list.split(/\s+/).filter(Boolean)) {
    const parts = toCodePoints(token);
    if (parts.length === 3 && parts[1] === 0x2d) {
      const [start, , end] = parts as [number, number, number];
      for (let codePoint = start; codePoint <= end; codePoint++) codePoints.push(codePoint);
    } else {
      codePoints.push(...parts);
    }
  }
  return toRanges([...new Set(codePoints)].sort((a, b) => a - b));
}

/** The exemplar characters the font lacks; empty when it supports the language. */
export function missingCharacters(
  codePoints: readonly CodePointRange[],
  exemplars: readonly CodePointRange[],
): CodePointRange[] {
  return subtractRanges(exemplars, mergeRanges(codePoints));
}

/** True when `text` uses only code points the font maps. */
export function canRender(codePoints: readonly CodePointRange[], text: string): boolean {
  const mapped = mergeRanges(codePoints);
  return toCodePoints(text).every(
    (codePoint) => codePoint === 0x20 || codePoint === 0x0a || isInRanges(codePoint, mapped),
  );
}
