// Builds small, synthetic TrueType files for tests, byte by byte, so the inspector can be tested
// on valid fonts, every damaged variant, and hostile inputs without committing font binaries.

export class Bytes {
  private readonly data: number[] = [];

  get length(): number {
    return this.data.length;
  }

  u8(value: number): this {
    this.data.push(value & 0xff);
    return this;
  }

  u16(value: number): this {
    return this.u8(value >> 8).u8(value);
  }

  i16(value: number): this {
    return this.u16(value < 0 ? value + 0x10000 : value);
  }

  u32(value: number): this {
    return this.u16(Math.floor(value / 0x10000)).u16(value % 0x10000);
  }

  fixed(value: number): this {
    const raw = Math.round(value * 65536);
    return this.u32(raw < 0 ? raw + 0x100000000 : raw);
  }

  tag(text: string): this {
    for (const character of text.padEnd(4, " ")) this.u8(character.charCodeAt(0));
    return this;
  }

  raw(bytes: Iterable<number>): this {
    for (const byte of bytes) this.u8(byte);
    return this;
  }

  toArray(): number[] {
    return [...this.data];
  }
}

const utf16 = (text: string) =>
  [...text].flatMap((character) => {
    const units: number[] = [];
    for (let index = 0; index < character.length; index++) {
      const unit = character.charCodeAt(index);
      units.push(unit >> 8, unit & 0xff);
    }
    return units;
  });

/** A cmap format 4 subtable where code point `start + i` maps to glyph `firstGlyph + i`. */
export function cmapFormat4(
  segments: readonly { start: number; end: number; firstGlyph: number }[],
): number[] {
  const all = [...segments, { start: 0xffff, end: 0xffff, firstGlyph: 0 }];
  const segCount = all.length;
  const body = new Bytes();
  for (const segment of all) body.u16(segment.end);
  body.u16(0);
  for (const segment of all) body.u16(segment.start);
  for (const segment of all)
    body.i16(segment.start === 0xffff ? 1 : segment.firstGlyph - segment.start);
  for (let index = 0; index < segCount; index++) body.u16(0);
  const header = new Bytes()
    .u16(4)
    .u16(14 + body.length)
    .u16(0)
    .u16(segCount * 2)
    .u16(0)
    .u16(0)
    .u16(0);
  return [...header.toArray(), ...body.toArray()];
}

/** A cmap format 12 subtable from `[first, last, startGlyph]` groups. */
export function cmapFormat12(groups: readonly (readonly [number, number, number])[]): number[] {
  const subtable = new Bytes()
    .u16(12)
    .u16(0)
    .u32(16 + groups.length * 12)
    .u32(0)
    .u32(groups.length);
  for (const [first, last, glyph] of groups) subtable.u32(first).u32(last).u32(glyph);
  return subtable.toArray();
}

/** A cmap table holding the given subtables under `[platform, encoding]`. */
export function cmapTable(subtables: readonly (readonly [number, number, number[]])[]): number[] {
  const header = new Bytes().u16(0).u16(subtables.length);
  let offset = 4 + subtables.length * 8;
  const bodies: number[] = [];
  for (const [platform, encoding, data] of subtables) {
    header.u16(platform).u16(encoding).u32(offset);
    offset += data.length;
    bodies.push(...data);
  }
  return [...header.toArray(), ...bodies];
}

export interface NameEntry {
  readonly id: number;
  readonly value: string;
  readonly platform?: number;
  readonly encoding?: number;
  readonly language?: number;
}

export function nameTable(entries: readonly NameEntry[]): number[] {
  const storage: number[] = [];
  const header = new Bytes()
    .u16(0)
    .u16(entries.length)
    .u16(6 + entries.length * 12);
  for (const entry of entries) {
    const platform = entry.platform ?? 3;
    const bytes =
      platform === 1
        ? [...entry.value].map((character) => character.charCodeAt(0) & 0xff)
        : utf16(entry.value);
    header
      .u16(platform)
      .u16(entry.encoding ?? (platform === 3 ? 1 : 0))
      .u16(entry.language ?? (platform === 3 ? 0x0409 : 0))
      .u16(entry.id)
      .u16(bytes.length)
      .u16(storage.length);
    storage.push(...bytes);
  }
  return [...header.toArray(), ...storage];
}

export function fvarTable(
  axes: readonly { tag: string; min: number; default: number; max: number; nameId?: number }[],
): number[] {
  const table = new Bytes().u16(1).u16(0).u16(16).u16(2).u16(axes.length).u16(20).u16(0).u16(0);
  for (const axis of axes) {
    table
      .tag(axis.tag)
      .fixed(axis.min)
      .fixed(axis.default)
      .fixed(axis.max)
      .u16(0)
      .u16(axis.nameId ?? 0);
  }
  return table.toArray();
}

export function headTable({ unitsPerEm = 1000, macStyle = 0, magic = 0x5f0f3cf5 } = {}): number[] {
  const table = new Bytes().u32(0x00010000).fixed(1).u32(0).u32(magic).u16(0).u16(unitsPerEm);
  while (table.length < 44) table.u8(0);
  table.u16(macStyle);
  while (table.length < 54) table.u8(0);
  return table.toArray();
}

export function maxpTable(glyphs = 10): number[] {
  return new Bytes().u32(0x00005000).u16(glyphs).toArray();
}

export function os2Table({ weightClass = 400, fsSelection = 0x40 } = {}): number[] {
  const table = new Bytes().u16(4).i16(500).u16(weightClass);
  while (table.length < 62) table.u8(0);
  table.u16(fsSelection);
  while (table.length < 96) table.u8(0);
  return table.toArray();
}

export function postTable(fixedPitch = false): number[] {
  const table = new Bytes()
    .u32(0x00030000)
    .fixed(0)
    .i16(0)
    .i16(0)
    .u32(fixedPitch ? 1 : 0);
  while (table.length < 32) table.u8(0);
  return table.toArray();
}

/** Assembles tables into an sfnt file. */
export function buildFont(
  tables: Readonly<Record<string, number[]>>,
  signature: number | string = 0x00010000,
): Uint8Array {
  const tags = Object.keys(tables).sort();
  const header = new Bytes();
  if (typeof signature === "string") header.tag(signature);
  else header.u32(signature);
  header.u16(tags.length).u16(0).u16(0).u16(0);
  let offset = 12 + tags.length * 16;
  const bodies: number[] = [];
  for (const tag of tags) {
    const data = tables[tag] as number[];
    header.tag(tag).u32(0).u32(offset).u32(data.length);
    const padded = [...data];
    while (padded.length % 4 !== 0) padded.push(0);
    bodies.push(...padded);
    offset += padded.length;
  }
  return new Uint8Array([...header.toArray(), ...bodies]);
}

/** A complete minimal font: Latin A–C and Ethiopic ሀ–ሆ, with names and optional axes. */
export function sampleFont(overrides: Partial<Record<string, number[]>> = {}): Uint8Array {
  return buildFont(sampleTables(overrides));
}

/** The tables of {@link sampleFont}; `undefined` in overrides removes a table. */
export function sampleTables(
  overrides: Partial<Record<string, number[]>> = {},
): Record<string, number[]> {
  const tables: Record<string, number[]> = {
    head: headTable(),
    maxp: maxpTable(20),
    "OS/2": os2Table(),
    post: postTable(),
    name: nameTable([
      { id: 0, value: "Copyright 2026 Test Authors" },
      { id: 1, value: "Test Ethiopic" },
      { id: 2, value: "Regular" },
      { id: 5, value: "Version 1.000" },
      { id: 13, value: "SIL Open Font License 1.1" },
      { id: 14, value: "https://openfontlicense.org" },
    ]),
    cmap: cmapTable([
      [
        3,
        1,
        cmapFormat4([
          { start: 0x41, end: 0x43, firstGlyph: 1 },
          { start: 0x1200, end: 0x1206, firstGlyph: 4 },
        ]),
      ],
    ]),
  };
  for (const [tag, data] of Object.entries(overrides)) {
    if (data) tables[tag] = data;
    else delete tables[tag];
  }
  return tables;
}

/**
 * A reversible stand-in for zlib and Brotli, so container tests need no Node.js APIs:
 * "compressing" drops trailing zero bytes and "decompressing" restores them.
 */
export const testCodec = {
  compress(data: readonly number[]): number[] {
    let end = data.length;
    while (end > 0 && data[end - 1] === 0) end--;
    return data.slice(0, end);
  },
  decompress(data: Uint8Array, expectedLength: number): Uint8Array {
    const output = new Uint8Array(expectedLength);
    output.set(data.subarray(0, expectedLength));
    return output;
  },
};

const pad4 = (data: number[]) => {
  const padded = [...data];
  while (padded.length % 4 !== 0) padded.push(0);
  return padded;
};

/** A WOFF 1.0 file: each table stored compressed when that makes it smaller. */
export function buildWoff(
  tables: Readonly<Record<string, number[]>>,
  flavor = 0x00010000,
): Uint8Array {
  const tags = Object.keys(tables).sort();
  let offset = 44 + tags.length * 20;
  const directory = new Bytes();
  const bodies: number[] = [];
  for (const tag of tags) {
    const original = tables[tag] as number[];
    const compressed = testCodec.compress(original);
    const stored = compressed.length < original.length ? compressed : original;
    directory.tag(tag).u32(offset).u32(stored.length).u32(original.length).u32(0);
    const padded = pad4(stored);
    bodies.push(...padded);
    offset += padded.length;
  }
  const header = new Bytes().tag("wOFF").u32(flavor).u32(offset).u16(tags.length).u16(0);
  header.u32(0).u16(1).u16(0).u32(0).u32(0).u32(0).u32(0).u32(0);
  return new Uint8Array([...header.toArray(), ...directory.toArray(), ...bodies]);
}

/** UIntBase128 (WOFF2 §4.1): 7 bits a byte, most significant first. */
export function uintBase128(value: number): number[] {
  const bytes = [value & 0x7f];
  for (let rest = Math.floor(value / 128); rest > 0; rest = Math.floor(rest / 128)) {
    bytes.unshift((rest & 0x7f) | 0x80);
  }
  return bytes;
}

const WOFF2_KNOWN = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post"];

export interface Woff2Table {
  readonly tag: string;
  readonly data: number[];
  /** Transform version (flag bits 6–7). glyf/loca are transformed at 0, others at 1–3. */
  readonly version?: number;
}

/** A WOFF2 file with a "compressed" stream, using known-tag indexes where it can. */
export function buildWoff2(tables: readonly Woff2Table[], flavor = 0x00010000): Uint8Array {
  const directory = new Bytes();
  const stream: number[] = [];
  for (const { tag, data, version = tag === "glyf" || tag === "loca" ? 3 : 0 } of tables) {
    const known = tag === "glyf" ? 10 : tag === "loca" ? 11 : WOFF2_KNOWN.indexOf(tag);
    directory.u8((known >= 0 ? known : 63) | (version << 6));
    if (known < 0) directory.tag(tag);
    // A transformed table is stored in its transformed length; here, the data as given.
    directory.raw(uintBase128(data.length));
    const transformed = tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0;
    if (transformed) directory.raw(uintBase128(data.length));
    stream.push(...data);
  }
  const compressed = testCodec.compress(stream);
  const header = new Bytes().tag("wOF2").u32(flavor).u32(0).u16(tables.length).u16(0);
  header.u32(0).u32(compressed.length).u16(1).u16(0).u32(0).u32(0).u32(0).u32(0).u32(0);
  return new Uint8Array([...header.toArray(), ...directory.toArray(), ...compressed]);
}

/** {@link sampleTables} as WOFF2 entries, in directory order. */
export function sampleWoff2Tables(overrides: Partial<Record<string, number[]>> = {}): Woff2Table[] {
  return Object.entries(sampleTables(overrides)).map(([tag, data]) => ({ tag, data }));
}
