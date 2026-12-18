import type { CodePointRange } from "@ethiopic/core";
import { MAX_CODE_POINT } from "@ethiopic/core";
import type { BinaryReader } from "./reader.js";
import { FontParseError } from "./reader.js";

// Each parser reads one OpenType table (https://learn.microsoft.com/typography/opentype/spec/).
// Readers are bounds-checked, and loops are capped by the bytes actually present.

/** Turns a sorted list of distinct code points into inclusive ranges. */
export function toRanges(sortedCodePoints: readonly number[]): CodePointRange[] {
  const ranges: CodePointRange[] = [];
  for (const codePoint of sortedCodePoints) {
    const last = ranges[ranges.length - 1];
    if (last && codePoint === last.end + 1) {
      ranges[ranges.length - 1] = { start: last.start, end: codePoint };
    } else {
      ranges.push({ start: codePoint, end: codePoint });
    }
  }
  return ranges;
}

interface CmapSubtable {
  readonly platformId: number;
  readonly encodingId: number;
  readonly offset: number;
}

// Unicode subtables in order of preference: full repertoire first, then BMP-only.
const PREFERRED_SUBTABLES: ReadonlyArray<readonly [platform: number, encoding: number]> = [
  [3, 10], // Windows, UCS-4
  [0, 6], // Unicode full repertoire
  [0, 4], // Unicode 2.0+ full repertoire
  [3, 1], // Windows, BMP
  [0, 3], // Unicode 2.0+ BMP
  [0, 2],
  [0, 1],
  [0, 0],
];

/**
 * Reads the code points a font maps to a real glyph (glyph 0, `.notdef`, doesn't count) from
 * its best Unicode `cmap` subtable. Supports formats 4 and 12, which every modern font uses.
 */
export function parseCmap(table: BinaryReader): CodePointRange[] {
  const count = table.uint16(2);
  const subtables: CmapSubtable[] = [];
  for (let index = 0; index < count; index++) {
    const record = 4 + index * 8;
    subtables.push({
      platformId: table.uint16(record),
      encodingId: table.uint16(record + 2),
      offset: table.uint32(record + 4),
    });
  }
  for (const [platform, encoding] of PREFERRED_SUBTABLES) {
    const subtable = subtables.find(
      (entry) => entry.platformId === platform && entry.encodingId === encoding,
    );
    if (!subtable) continue;
    const format = table.uint16(subtable.offset);
    if (format === 12) return parseFormat12(table, subtable.offset);
    if (format === 4) return toRanges(parseFormat4(table, subtable.offset));
  }
  throw new FontParseError(
    "unsupported-format",
    "The font has no Unicode cmap subtable in format 4 or 12, so its characters can't be read.",
  );
}

function parseFormat4(table: BinaryReader, start: number): number[] {
  const segCount = table.uint16(start + 6) / 2;
  const endCodes = start + 14;
  const startCodes = endCodes + segCount * 2 + 2;
  const idDeltas = startCodes + segCount * 2;
  const idRangeOffsets = idDeltas + segCount * 2;
  const codePoints: number[] = [];
  let previousEnd = -1;

  for (let segment = 0; segment < segCount; segment++) {
    const endCode = table.uint16(endCodes + segment * 2);
    const startCode = table.uint16(startCodes + segment * 2);
    const idDelta = table.int16(idDeltas + segment * 2);
    const rangeOffsetPosition = idRangeOffsets + segment * 2;
    const idRangeOffset = table.uint16(rangeOffsetPosition);
    // The spec requires sorted, disjoint segments. Enforcing it caps the loop below at 65,536
    // iterations in total, whatever the data claims.
    if (startCode > endCode || startCode <= previousEnd) {
      throw new FontParseError("malformed", "The cmap format 4 segments overlap or are unsorted.");
    }
    previousEnd = endCode;

    for (let code = startCode; code <= endCode && code !== 0xffff; code++) {
      let glyph: number;
      if (idRangeOffset === 0) {
        glyph = (code + idDelta) & 0xffff;
      } else {
        // The offset is relative to the idRangeOffset entry itself (OpenType spec, format 4).
        const glyphPosition = rangeOffsetPosition + idRangeOffset + (code - startCode) * 2;
        const raw = table.uint16(glyphPosition);
        glyph = raw === 0 ? 0 : (raw + idDelta) & 0xffff;
      }
      if (glyph !== 0) codePoints.push(code);
    }
  }
  return codePoints;
}

/**
 * Format 12 maps whole ranges, so it is read as ranges and never expanded code point by code
 * point: a hostile font can declare huge groups, but the work stays proportional to the group
 * count, which the table's size bounds.
 */
function parseFormat12(table: BinaryReader, start: number): CodePointRange[] {
  const groups = table.uint32(start + 12);
  if (start + 16 + groups * 12 > table.length) {
    throw new FontParseError("malformed", "The cmap format 12 subtable is truncated.");
  }
  const ranges: CodePointRange[] = [];
  for (let group = 0; group < groups; group++) {
    const record = start + 16 + group * 12;
    const startGlyph = table.uint32(record + 8);
    // Only the first code point of a group starting at glyph 0 maps to .notdef.
    const first = table.uint32(record) + (startGlyph === 0 ? 1 : 0);
    const last = Math.min(table.uint32(record + 4), MAX_CODE_POINT);
    if (first <= last) ranges.push({ start: first, end: last });
  }
  return mergeRanges(ranges);
}

/** Sorts ranges and joins the ones that overlap or touch. */
export function mergeRanges(ranges: readonly CodePointRange[]): CodePointRange[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: CodePointRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end + 1) {
      merged[merged.length - 1] = { start: last.start, end: Math.max(last.end, range.end) };
    } else {
      merged.push(range);
    }
  }
  return merged;
}

/** Strings from the `name` table that inspection reports. */
export interface FontNames {
  readonly copyright?: string;
  readonly family?: string;
  readonly subfamily?: string;
  readonly fullName?: string;
  readonly version?: string;
  readonly postScriptName?: string;
  readonly manufacturer?: string;
  readonly designer?: string;
  readonly vendorUrl?: string;
  readonly designerUrl?: string;
  readonly license?: string;
  readonly licenseUrl?: string;
  readonly typographicFamily?: string;
  readonly typographicSubfamily?: string;
}

const NAME_IDS: ReadonlyArray<readonly [id: number, key: keyof FontNames]> = [
  [0, "copyright"],
  [1, "family"],
  [2, "subfamily"],
  [4, "fullName"],
  [5, "version"],
  [6, "postScriptName"],
  [8, "manufacturer"],
  [9, "designer"],
  [11, "vendorUrl"],
  [12, "designerUrl"],
  [13, "license"],
  [14, "licenseUrl"],
  [16, "typographicFamily"],
  [17, "typographicSubfamily"],
];

interface NameRecord {
  readonly platformId: number;
  readonly encodingId: number;
  readonly languageId: number;
  readonly nameId: number;
  readonly length: number;
  readonly offset: number;
}

/** Ranks a record: English Windows names first, then other Unicode records, then Mac Roman. */
function nameRank(record: NameRecord): number {
  const unicode = record.platformId === 0 || (record.platformId === 3 && record.encodingId <= 10);
  if (record.platformId === 3 && record.languageId === 0x0409 && unicode) return 0;
  if (record.platformId === 3 && unicode) return 1;
  if (record.platformId === 0) return 2;
  if (record.platformId === 1 && record.encodingId === 0 && record.languageId === 0) return 3;
  return Number.POSITIVE_INFINITY;
}

/** Reads the `name` table, returning the best record for each id in {@link NAME_IDS}. */
export function parseNames(table: BinaryReader): {
  readonly names: FontNames;
  readonly byId: ReadonlyMap<number, string>;
} {
  const count = table.uint16(2);
  const storage = table.uint16(4);
  const best = new Map<number, { readonly rank: number; readonly value: string }>();

  for (let index = 0; index < count; index++) {
    const position = 6 + index * 12;
    const record: NameRecord = {
      platformId: table.uint16(position),
      encodingId: table.uint16(position + 2),
      languageId: table.uint16(position + 4),
      nameId: table.uint16(position + 6),
      length: table.uint16(position + 8),
      offset: table.uint16(position + 10),
    };
    const rank = nameRank(record);
    if (rank === Number.POSITIVE_INFINITY) continue;
    const current = best.get(record.nameId);
    if (current && current.rank <= rank) continue;
    const bytes = table.slice(storage + record.offset, record.length, "name table").bytes;
    const value = record.platformId === 1 ? decodeMacRoman(bytes) : decodeUtf16Be(bytes);
    best.set(record.nameId, { rank, value });
  }

  const byId = new Map([...best].map(([id, entry]) => [id, entry.value]));
  const names: Record<string, string> = {};
  for (const [id, key] of NAME_IDS) {
    const value = byId.get(id);
    if (value !== undefined && value.length > 0) names[key] = value;
  }
  return { names: names as FontNames, byId };
}

function decodeUtf16Be(bytes: Uint8Array): string {
  let text = "";
  for (let index = 0; index + 1 < bytes.length; index += 2) {
    text += String.fromCharCode(((bytes[index] as number) << 8) | (bytes[index + 1] as number));
  }
  return text;
}

/** ASCII is identical in Mac Roman; other bytes, rare in modern fonts, become U+FFFD. */
function decodeMacRoman(bytes: Uint8Array): string {
  return String.fromCharCode(...[...bytes].map((byte) => (byte < 0x80 ? byte : 0xfffd)));
}

/** A variation axis from the `fvar` table. */
export interface FontAxis {
  /** Four-character tag: `wght`, `wdth`, `opsz`, `ital`, `slnt`, or a custom uppercase tag. */
  readonly tag: string;
  /** The axis's display name from the font, when it has one. */
  readonly name?: string;
  readonly min: number;
  readonly default: number;
  readonly max: number;
}

/** Reads the variation axes of a variable font. */
export function parseFvar(table: BinaryReader, names: ReadonlyMap<number, string>): FontAxis[] {
  const axesOffset = table.uint16(4);
  const axisCount = table.uint16(8);
  const axisSize = table.uint16(10);
  if (axisSize < 20) throw new FontParseError("malformed", "The fvar table has a bad axis size.");
  const axes: FontAxis[] = [];
  for (let index = 0; index < axisCount; index++) {
    const position = axesOffset + index * axisSize;
    const name = names.get(table.uint16(position + 18));
    axes.push({
      tag: table.tag(position),
      ...(name ? { name } : {}),
      min: table.fixed(position + 4),
      default: table.fixed(position + 8),
      max: table.fixed(position + 12),
    });
  }
  return axes;
}
