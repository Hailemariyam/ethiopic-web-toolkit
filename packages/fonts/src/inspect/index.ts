import type { CodePointRange } from "@ethiopic/core";
import type { FontContainer, InspectOptions } from "./containers.js";
import { readFontTables } from "./containers.js";
import { BinaryReader, FontParseError } from "./reader.js";
import type { FontAxis, FontNames } from "./tables.js";
import { parseCmap, parseFvar, parseNames } from "./tables.js";

export { FontParseError } from "./reader.js";
export type { Decompressor, FontContainer, InspectOptions } from "./containers.js";
export type { FontParseFailure } from "./reader.js";
export type { FontAxis, FontNames } from "./tables.js";
export { toRanges } from "./tables.js";

/** What `inspectFont` reads from a font file. */
export interface FontInspection {
  /** The file format: a plain TrueType/OpenType file (`sfnt`), WOFF or WOFF2. */
  readonly container: FontContainer;
  /** `truetype` for glyf outlines, `opentype` for CFF outlines (`OTTO` files). */
  readonly outlines: "truetype" | "opentype";
  readonly names: FontNames;
  /** The family name CSS should use: the typographic family (name 16) or the family (name 1). */
  readonly familyName?: string;
  /** OS/2 usWeightClass: 400 regular, 700 bold. For a variable font, the default instance's. */
  readonly weightClass?: number;
  /** True when OS/2 or head marks the font italic. */
  readonly italic: boolean;
  /** True when the `post` table marks the font as fixed pitch (monospaced). */
  readonly monospace: boolean;
  /** Variation axes; empty for a static font. */
  readonly axes: readonly FontAxis[];
  readonly unitsPerEm: number;
  readonly glyphCount: number;
  /** Code points mapped to a real glyph, as sorted inclusive ranges. */
  readonly codePoints: readonly CodePointRange[];
}

/**
 * Reads metadata and character coverage from a font: TrueType (`.ttf`), OpenType (`.otf`), or
 * WOFF and WOFF2 when you pass a decompressor for them. It is pure and synchronous, runs in
 * browsers and Node.js, and treats the data as untrusted: every read is bounds-checked.
 *
 * @example
 * import { brotliDecompressSync, inflateSync } from "node:zlib";
 * inspectFont(bytes, {
 *   inflate: (data, size) => inflateSync(data, { maxOutputLength: size }),
 *   brotliDecompress: (data, size) => brotliDecompressSync(data, { maxOutputLength: size }),
 * });
 *
 * @throws FontParseError when the data isn't a font it can read, or is damaged.
 */
export function inspectFont(
  data: ArrayBuffer | Uint8Array,
  options: InspectOptions = {},
): FontInspection {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const { container, flavor, tables } = readFontTables(new BinaryReader(bytes), options);
  const outlines = flavor === 0x4f54544f ? "opentype" : "truetype";
  const table = (tag: string): BinaryReader => {
    const found = tables.get(tag);
    if (!found) throw new FontParseError("malformed", `The font has no ${tag} table.`);
    return found;
  };

  const head = table("head");
  if (head.uint32(12) !== 0x5f0f3cf5) {
    throw new FontParseError("malformed", "The head table has a bad magic number.");
  }
  const { names, byId } = tables.has("name")
    ? parseNames(table("name"))
    : { names: {}, byId: new Map<number, string>() };
  const os2 = tables.get("OS/2");
  const post = tables.get("post");
  const fvar = tables.get("fvar");
  const familyName = names.typographicFamily ?? names.family;

  return {
    container,
    outlines,
    names,
    ...(familyName ? { familyName } : {}),
    ...(os2 ? { weightClass: os2.uint16(4) } : {}),
    // OS/2 fsSelection bit 0, or head macStyle bit 1.
    italic: (os2 ? (os2.uint16(62) & 1) !== 0 : false) || (head.uint16(44) & 2) !== 0,
    monospace: post ? post.uint32(12) !== 0 : false,
    axes: fvar ? parseFvar(fvar, byId) : [],
    unitsPerEm: head.uint16(18),
    glyphCount: table("maxp").uint16(4),
    codePoints: parseCmap(table("cmap")),
  };
}
