import { describe, expect, it } from "vitest";
import {
  buildFont,
  Bytes,
  cmapFormat12,
  cmapFormat4,
  cmapTable,
  fvarTable,
  headTable,
  nameTable,
  os2Table,
  postTable,
  sampleFont,
  sampleTables,
  sampleWoff2Tables,
  buildWoff,
  buildWoff2,
  testCodec,
  uintBase128,
} from "../test-support/font-builder.js";
import { readUIntBase128 } from "./containers.js";
import { FontParseError, inspectFont } from "./index.js";
import { BinaryReader } from "./reader.js";
import { mergeRanges, toRanges } from "./tables.js";

function failure(run: () => unknown): FontParseError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(FontParseError);
    return error as FontParseError;
  }
  throw new Error("expected a FontParseError");
}

describe("inspectFont", () => {
  it("reads names, metrics, flags and mapped code points", () => {
    const info = inspectFont(sampleFont());
    expect(info).toMatchObject({
      outlines: "truetype",
      familyName: "Test Ethiopic",
      weightClass: 400,
      italic: false,
      monospace: false,
      axes: [],
      unitsPerEm: 1000,
      glyphCount: 20,
    });
    expect(info.names).toEqual({
      copyright: "Copyright 2026 Test Authors",
      family: "Test Ethiopic",
      subfamily: "Regular",
      version: "Version 1.000",
      license: "SIL Open Font License 1.1",
      licenseUrl: "https://openfontlicense.org",
    });
    expect(info.codePoints).toEqual([
      { start: 0x41, end: 0x43 },
      { start: 0x1200, end: 0x1206 },
    ]);
  });

  it("accepts an ArrayBuffer and CFF (OTTO) fonts", () => {
    const bytes = sampleFont();
    expect(inspectFont(bytes.slice().buffer).familyName).toBe("Test Ethiopic");
    const otf = bytes.slice();
    otf.set([0x4f, 0x54, 0x54, 0x4f], 0);
    expect(inspectFont(otf).outlines).toBe("opentype");
  });

  it("prefers the typographic family and reads variation axes with their names", () => {
    const info = inspectFont(
      sampleFont({
        name: nameTable([
          { id: 1, value: "Test Ethiopic Light" },
          { id: 16, value: "Test Ethiopic" },
          { id: 256, value: "Weight" },
        ]),
        fvar: fvarTable([
          { tag: "wght", min: 100, default: 400, max: 900, nameId: 256 },
          { tag: "wdth", min: 62.5, default: 100, max: 100 },
        ]),
      }),
    );
    expect(info.familyName).toBe("Test Ethiopic");
    expect(info.axes).toEqual([
      { tag: "wght", name: "Weight", min: 100, default: 400, max: 900 },
      { tag: "wdth", min: 62.5, default: 100, max: 100 },
    ]);
  });

  it("reads italic and monospace flags", () => {
    expect(inspectFont(sampleFont({ "OS/2": os2Table({ fsSelection: 1 }) })).italic).toBe(true);
    expect(
      inspectFont(sampleFont({ head: headTable({ macStyle: 2 }), "OS/2": undefined })).italic,
    ).toBe(true);
    expect(inspectFont(sampleFont({ post: postTable(true) })).monospace).toBe(true);
    const bare = inspectFont(sampleFont({ "OS/2": undefined, post: undefined, name: undefined }));
    expect(bare).toMatchObject({ italic: false, monospace: false, names: {} });
    expect(bare.weightClass).toBeUndefined();
    expect(bare.familyName).toBeUndefined();
  });

  it("chooses English Windows names over other records, and decodes Mac Roman", () => {
    const info = inspectFont(
      sampleFont({
        name: nameTable([
          { id: 1, value: "Mac Name", platform: 1 },
          { id: 1, value: "Amharic Name", language: 0x045e },
          { id: 1, value: "English Name" },
          { id: 2, value: "Bold", platform: 1 },
          { id: 2, value: "Ignored", platform: 3, encoding: 99 },
          { id: 4, value: "Unicode Name", platform: 0, encoding: 3 },
          { id: 9, value: "Café", platform: 1 },
        ]),
      }),
    );
    expect(info.names.family).toBe("English Name");
    expect(info.names.subfamily).toBe("Bold");
    expect(info.names.fullName).toBe("Unicode Name");
    expect(info.names.designer).toBe("Caf�");
  });

  it("decodes names outside the Basic Multilingual Plane", () => {
    const info = inspectFont(sampleFont({ name: nameTable([{ id: 1, value: "ሀ \u{1e7e0}" }]) }));
    expect(info.familyName).toBe("ሀ \u{1e7e0}");
  });
});

describe("cmap parsing", () => {
  const withCmap = (subtables: Parameters<typeof cmapTable>[0]) =>
    inspectFont(sampleFont({ cmap: cmapTable(subtables) })).codePoints;

  it("prefers a format 12 subtable and reads astral code points", () => {
    expect(
      withCmap([
        [3, 1, cmapFormat4([{ start: 0x41, end: 0x41, firstGlyph: 1 }])],
        [
          3,
          10,
          cmapFormat12([
            [0x1e7e0, 0x1e7e6, 5],
            [0x41, 0x41, 1],
          ]),
        ],
      ]),
    ).toEqual([
      { start: 0x41, end: 0x41 },
      { start: 0x1e7e0, end: 0x1e7e6 },
    ]);
  });

  it("skips code points mapped to glyph 0 (.notdef)", () => {
    expect(withCmap([[0, 4, cmapFormat12([[0x40, 0x42, 0]])]])).toEqual([
      { start: 0x41, end: 0x42 },
    ]);
    expect(withCmap([[3, 1, cmapFormat4([{ start: 0x41, end: 0x42, firstGlyph: 0 }])]])).toEqual([
      { start: 0x42, end: 0x42 },
    ]);
  });

  it("follows idRangeOffset into the glyph array", () => {
    // One segment U+0041–U+0043 whose glyphs come from the glyph array: 7, 0, 9.
    const subtable = new Bytes()
      .u16(4)
      .u16(0)
      .u16(0)
      .u16(4)
      .u16(0)
      .u16(0)
      .u16(0)
      .u16(0x43)
      .u16(0xffff) // endCode
      .u16(0)
      .u16(0x41)
      .u16(0xffff) // startCode
      .i16(0)
      .i16(1) // idDelta
      .u16(4)
      .u16(0) // idRangeOffset: 4 bytes from the first entry → the glyph array
      .u16(7)
      .u16(0)
      .u16(9) // glyph array
      .toArray();
    expect(withCmap([[3, 1, subtable]])).toEqual([
      { start: 0x41, end: 0x41 },
      { start: 0x43, end: 0x43 },
    ]);
  });

  it("falls back through Unicode platform subtables, skipping other formats", () => {
    const format6 = new Bytes().u16(6).u16(10).u16(0).u16(0x41).u16(0).toArray();
    expect(
      withCmap([
        [3, 10, format6],
        [0, 3, cmapFormat4([{ start: 0x1200, end: 0x1200, firstGlyph: 3 }])],
      ]),
    ).toEqual([{ start: 0x1200, end: 0x1200 }]);
  });

  it("rejects fonts without a usable Unicode subtable", () => {
    const error = failure(() =>
      withCmap([[1, 0, cmapFormat4([{ start: 0x41, end: 0x41, firstGlyph: 1 }])]]),
    );
    expect(error.reason).toBe("unsupported-format");
  });

  it("rejects overlapping format 4 segments instead of iterating them", () => {
    const overlapping = cmapFormat4([
      { start: 0x41, end: 0x50, firstGlyph: 1 },
      { start: 0x45, end: 0x60, firstGlyph: 1 },
    ]);
    expect(failure(() => withCmap([[3, 1, overlapping]])).message).toMatch(/overlap/);
  });

  it("keeps huge format 12 groups as ranges, and rejects impossible group counts", () => {
    expect(
      withCmap([
        [
          3,
          10,
          cmapFormat12([
            [0, 0x10ffff, 1],
            [0x41, 0x7fffffff, 1],
          ]),
        ],
      ]),
    ).toEqual([{ start: 0, end: 0x10ffff }]);
    const lying = cmapFormat12([[0x41, 0x41, 1]]);
    lying.splice(12, 4, 0x0f, 0xff, 0xff, 0xff); // claims 268 million groups
    expect(failure(() => withCmap([[3, 10, lying]])).message).toMatch(/truncated/);
  });
});

describe("WOFF and WOFF2", () => {
  const codecs = { inflate: testCodec.decompress, brotliDecompress: testCodec.decompress };
  const withoutContainer = ({ container: _container, ...rest }: ReturnType<typeof inspectFont>) =>
    rest;
  const reference = withoutContainer(inspectFont(sampleFont()));

  it("reads the same data from every container", () => {
    const woff = inspectFont(buildWoff(sampleTables()), codecs);
    expect(woff.container).toBe("woff");
    expect(withoutContainer(woff)).toEqual(reference);
    const woff2 = inspectFont(buildWoff2(sampleWoff2Tables()), codecs);
    expect(woff2.container).toBe("woff2");
    expect(withoutContainer(woff2)).toEqual(reference);
    expect(inspectFont(sampleFont()).container).toBe("sfnt");
  });

  it("walks transformed tables and arbitrary tags in the WOFF2 directory", () => {
    const tables = [
      { tag: "glyf", data: [1, 2, 3, 4, 5], version: 0 },
      { tag: "loca", data: [], version: 0 },
      { tag: "hmtx", data: [9, 9], version: 1 },
      { tag: "Zapf", data: [7] },
      ...sampleWoff2Tables(),
    ];
    expect(withoutContainer(inspectFont(buildWoff2(tables, 0x4f54544f), codecs))).toEqual({
      ...reference,
      outlines: "opentype",
    });
  });

  it("asks for a decompressor instead of guessing", () => {
    const woff2 = failure(() => inspectFont(buildWoff2(sampleWoff2Tables())));
    expect(woff2.reason).toBe("unsupported-format");
    expect(woff2.message).toMatch(/WOFF2 file\. Pass the `brotliDecompress` option/);
    expect(failure(() => inspectFont(buildWoff(sampleTables()))).message).toMatch(/`inflate`/);
    expect(
      failure(() => inspectFont(buildWoff2(sampleWoff2Tables(), 0x74746366), codecs)).reason,
    ).toBe("unsupported-format");
  });

  it("refuses decompression bombs and decompressor failures", () => {
    const decompress = (data: Uint8Array, size: number) => testCodec.decompress(data, size);
    const huge = buildWoff2([{ tag: "Zzzz", data: [] }]);
    // Patch the table's length to 2^30 bytes: the decompressor must not even be called.
    const directoryLength = 48 + 1 + 4;
    const bomb = new Uint8Array([
      ...huge.subarray(0, directoryLength),
      ...uintBase128(2 ** 30),
      ...huge.subarray(directoryLength + 1),
    ]);
    let calls = 0;
    const counting = (data: Uint8Array, size: number) => (calls++, decompress(data, size));
    expect(failure(() => inspectFont(bomb, { brotliDecompress: counting })).message).toMatch(
      /claims 1073741824 bytes/,
    );
    expect(calls).toBe(0);

    const broken = failure(() =>
      inspectFont(buildWoff2(sampleWoff2Tables()), {
        brotliDecompress: () => {
          throw new Error("corrupt stream");
        },
      }),
    );
    expect(broken.message).toMatch(/couldn't be decompressed/);
    expect((broken.cause as Error).message).toBe("corrupt stream");
    expect(
      failure(() => inspectFont(buildWoff(sampleTables()), { inflate: (data) => data })).message,
    ).toMatch(/decompressed to \d+ bytes instead of \d+/);
  });

  it("rejects WOFF tables that grow when compressed", () => {
    const woff = buildWoff(sampleTables());
    // First directory entry: compLength one byte more than origLength.
    const view = new DataView(woff.buffer);
    view.setUint32(44 + 8, view.getUint32(44 + 12) + 1);
    expect(failure(() => inspectFont(woff, codecs)).message).toMatch(/larger compressed than not/);
  });

  it("decodes UIntBase128 strictly", () => {
    const read = (bytes: number[]) => readUIntBase128(new BinaryReader(new Uint8Array(bytes)), 0);
    expect(read([0x3f])).toEqual([63, 1]);
    expect(read([0x8f, 0xff, 0xff, 0xff, 0x7f])).toEqual([0xffffffff, 5]);
    expect(read(uintBase128(300))).toEqual([300, 2]);
    expect(failure(() => read([0x80, 0x01])).message).toMatch(/leading zero/);
    expect(failure(() => read([0x90, 0x80, 0x80, 0x80, 0x00])).message).toMatch(/overflows/);
    expect(failure(() => read([0x81, 0x80, 0x80, 0x80, 0x80, 0x00])).message).toMatch(
      /longer than 5/,
    );
    expect(failure(() => read([0x81])).message).toMatch(/truncated/);
  });
});

describe("damaged and unsupported files", () => {
  it("names collections and other formats", () => {
    const ttc = sampleFont();
    ttc.set([0x74, 0x74, 0x63, 0x66], 0);
    expect(failure(() => inspectFont(ttc)).reason).toBe("unsupported-format");
    expect(
      failure(() => inspectFont(new TextEncoder().encode("<!DOCTYPE html><html>"))).reason,
    ).toBe("unsupported-format");
  });

  it("reports truncation anywhere instead of reading out of bounds", () => {
    const font = sampleFont();
    expect(failure(() => inspectFont(font.subarray(0, 8))).message).toMatch(/too short/);
    for (const cut of [20, 60, 200, font.length - 40]) {
      const error = failure(() => inspectFont(font.subarray(0, cut)));
      expect(error.reason).toBe("malformed");
      expect(error.code).toBe("INVALID_VALUE");
    }
  });

  it("rejects bad headers, missing tables and bad axes", () => {
    expect(failure(() => inspectFont(buildFont({}))).message).toMatch(/0 tables/);
    expect(
      failure(() => inspectFont(sampleFont({ head: headTable({ magic: 1 }) }))).message,
    ).toMatch(/magic/);
    expect(failure(() => inspectFont(sampleFont({ maxp: undefined }))).message).toMatch(
      /no maxp table/,
    );
    const badAxis = fvarTable([{ tag: "wght", min: 1, default: 1, max: 1 }]);
    badAxis.splice(10, 2, 0, 8); // axis size 8 < 20
    expect(failure(() => inspectFont(sampleFont({ fvar: badAxis }))).message).toMatch(/axis size/);
  });
});

describe("range helpers", () => {
  it("builds and merges ranges", () => {
    expect(toRanges([1, 2, 3, 5, 7, 8])).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 5 },
      { start: 7, end: 8 },
    ]);
    expect(toRanges([])).toEqual([]);
    expect(
      mergeRanges([
        { start: 10, end: 12 },
        { start: 1, end: 3 },
        { start: 4, end: 5 },
        { start: 11, end: 20 },
      ]),
    ).toEqual([
      { start: 1, end: 5 },
      { start: 10, end: 20 },
    ]);
  });
});
