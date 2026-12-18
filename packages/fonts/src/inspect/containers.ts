import { BinaryReader, FontParseError } from "./reader.js";

/**
 * Decompresses `data` into exactly `expectedLength` bytes. The length lets an implementation
 * refuse to produce more (a decompression bomb): in Node.js, pass it as `maxOutputLength`.
 */
export type Decompressor = (data: Uint8Array, expectedLength: number) => Uint8Array;

/** Decompressors for the web font containers. The library bundles none, to stay dependency-free. */
export interface InspectOptions {
  /**
   * Inflates a zlib-compressed WOFF table.
   *
   * @example (data, size) => zlib.inflateSync(data, { maxOutputLength: size })
   */
  readonly inflate?: Decompressor;
  /**
   * Decompresses the Brotli stream of a WOFF2 file.
   *
   * @example (data, size) => zlib.brotliDecompressSync(data, { maxOutputLength: size })
   */
  readonly brotliDecompress?: Decompressor;
}

export type FontContainer = "sfnt" | "woff" | "woff2";

export interface FontTables {
  readonly container: FontContainer;
  /** The SFNT version: 0x00010000 or "true" for TrueType outlines, "OTTO" for CFF. */
  readonly flavor: number;
  readonly tables: ReadonlyMap<string, BinaryReader>;
}

const MAX_TABLES = 512;
/** Fonts larger than this when decompressed are refused: no real web font comes close. */
const MAX_DECOMPRESSED = 64 * 1024 * 1024;

function tableCount(count: number): number {
  if (count === 0 || count > MAX_TABLES) {
    throw new FontParseError("malformed", `The font declares ${count} tables.`);
  }
  return count;
}

function decompress(
  decompressor: Decompressor,
  data: Uint8Array,
  expectedLength: number,
  label: string,
): BinaryReader {
  if (expectedLength > MAX_DECOMPRESSED) {
    throw new FontParseError(
      "malformed",
      `The ${label} claims ${expectedLength} bytes when decompressed.`,
    );
  }
  let output: Uint8Array;
  try {
    output = decompressor(data, expectedLength);
  } catch (cause) {
    throw new FontParseError("malformed", `The ${label} couldn't be decompressed.`, { cause });
  }
  if (output.byteLength !== expectedLength) {
    throw new FontParseError(
      "malformed",
      `The ${label} decompressed to ${output.byteLength} bytes instead of ${expectedLength}.`,
    );
  }
  return new BinaryReader(output, label);
}

function readSfnt(font: BinaryReader): FontTables {
  const count = tableCount(font.uint16(4));
  const tables = new Map<string, BinaryReader>();
  for (let index = 0; index < count; index++) {
    const record = 12 + index * 16;
    const tag = font.tag(record);
    tables.set(tag, font.slice(font.uint32(record + 8), font.uint32(record + 12), `${tag} table`));
  }
  return { container: "sfnt", flavor: font.uint32(0), tables };
}

// WOFF 1.0: https://www.w3.org/TR/WOFF/
function readWoff(font: BinaryReader, inflate: Decompressor): FontTables {
  const count = tableCount(font.uint16(12));
  const tables = new Map<string, BinaryReader>();
  for (let index = 0; index < count; index++) {
    const entry = 44 + index * 20;
    const tag = font.tag(entry);
    const compressedLength = font.uint32(entry + 8);
    const originalLength = font.uint32(entry + 12);
    const stored = font.slice(font.uint32(entry + 4), compressedLength, `${tag} table`);
    if (compressedLength > originalLength) {
      throw new FontParseError("malformed", `The WOFF ${tag} table is larger compressed than not.`);
    }
    tables.set(
      tag,
      compressedLength === originalLength
        ? stored
        : decompress(inflate, stored.bytes, originalLength, `${tag} table`),
    );
  }
  return { container: "woff", flavor: font.uint32(4), tables };
}

// WOFF2: https://www.w3.org/TR/WOFF2/ (section 5, table directory).
const KNOWN_TAGS = [
  "cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca",
  "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea",
  "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL",
  "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar",
  "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat",
  "Gloc", "Feat", "Sill",
]; // prettier-ignore

/** Reads a UIntBase128 (WOFF2 §4.1), returning the value and the offset after it. */
export function readUIntBase128(font: BinaryReader, offset: number): [number, number] {
  let value = 0;
  for (let index = 0; index < 5; index++) {
    const byte = font.uint8(offset + index);
    if (index === 0 && byte === 0x80) {
      throw new FontParseError("malformed", "A WOFF2 number has a leading zero.");
    }
    if (value > 0x1ffffff) throw new FontParseError("malformed", "A WOFF2 number overflows.");
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return [value, offset + index + 1];
  }
  throw new FontParseError("malformed", "A WOFF2 number is longer than 5 bytes.");
}

function readWoff2(font: BinaryReader, brotliDecompress: Decompressor): FontTables {
  const flavor = font.uint32(4);
  if (flavor === 0x74746366) {
    throw new FontParseError("unsupported-format", "This WOFF2 file is a font collection.");
  }
  const count = tableCount(font.uint16(12));
  const compressedLength = font.uint32(20);
  const entries: { tag: string; length: number }[] = [];
  let offset = 48;
  for (let index = 0; index < count; index++) {
    const flags = font.uint8(offset);
    offset += 1;
    let tag = KNOWN_TAGS[flags & 0x3f];
    if (tag === undefined) {
      tag = font.tag(offset);
      offset += 4;
    }
    const [originalLength, next] = readUIntBase128(font, offset);
    offset = next;
    // glyf and loca are transformed unless the version is 3; other tables only if it isn't 0.
    const version = flags >> 6;
    const transformed = tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0;
    let length = originalLength;
    if (transformed) [length, offset] = readUIntBase128(font, offset);
    entries.push({ tag, length });
  }
  const total = entries.reduce((sum, entry) => sum + entry.length, 0);
  const stream = decompress(
    brotliDecompress,
    font.slice(offset, compressedLength, "WOFF2 data").bytes,
    total,
    "WOFF2 data",
  );
  // Tables follow each other in the decompressed stream without padding.
  const tables = new Map<string, BinaryReader>();
  let position = 0;
  for (const { tag, length } of entries) {
    tables.set(tag, stream.slice(position, length, `${tag} table`));
    position += length;
  }
  return { container: "woff2", flavor, tables };
}

/** Reads the table directory of an SFNT, WOFF or WOFF2 font. */
export function readFontTables(font: BinaryReader, options: InspectOptions = {}): FontTables {
  if (font.length < 12)
    throw new FontParseError("malformed", "The data is too short to be a font.");
  const signature = font.tag(0);
  if (signature === "wOFF" || signature === "wOF2") {
    const woff2 = signature === "wOF2";
    const decompressor = woff2 ? options.brotliDecompress : options.inflate;
    if (!decompressor) {
      throw new FontParseError(
        "unsupported-format",
        `This is a ${woff2 ? "WOFF2" : "WOFF"} file. Pass the \`${woff2 ? "brotliDecompress" : "inflate"}\` option to read it, or inspect the TTF or OTF it was made from.`,
      );
    }
    return woff2 ? readWoff2(font, decompressor) : readWoff(font, decompressor);
  }
  if (signature === "ttcf") {
    throw new FontParseError(
      "unsupported-format",
      "This is a font collection (TTC). Extract one font from it first.",
    );
  }
  if (signature !== "OTTO" && signature !== "true" && font.uint32(0) !== 0x00010000) {
    throw new FontParseError("unsupported-format", "The data is not a TrueType or OpenType font.");
  }
  return readSfnt(font);
}
