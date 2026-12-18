/** An inclusive range of code points. */
export interface CodePointRange {
  readonly start: number;
  readonly end: number;
}

/**
 * True when `codePoint` falls in one of `ranges`. The ranges must be sorted by `start` and must
 * not overlap (every range table in the toolkit is); the lookup is a binary search.
 */
export function isInRanges(codePoint: number, ranges: readonly CodePointRange[]): boolean {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const range = ranges[middle] as CodePointRange;
    if (codePoint < range.start) high = middle - 1;
    else if (codePoint > range.end) low = middle + 1;
    else return true;
  }
  return false;
}

/** Number of code points the ranges cover together. */
export function countCodePoints(ranges: readonly CodePointRange[]): number {
  return ranges.reduce((total, range) => total + range.end - range.start + 1, 0);
}
