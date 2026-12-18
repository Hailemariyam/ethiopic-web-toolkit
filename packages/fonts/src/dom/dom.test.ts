import { EthiopicError } from "@ethiopic/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FontFaceRule } from "../css.js";
import { createFontFace, createFontLoader, loadFontFace, whenFontsReady } from "./index.js";

// Node has no CSS Font Loading API, so these tests stand in a minimal FontFace and font set.
// The playground's Playwright tests load real fonts in a browser.

class FakeFontFace {
  static failing = new Set<string>();
  static created: FakeFontFace[] = [];
  status = "unloaded";

  constructor(
    readonly family: string,
    readonly source: string,
    readonly descriptors: Record<string, string>,
  ) {
    FakeFontFace.created.push(this);
  }

  async load() {
    if (FakeFontFace.failing.has(this.family)) {
      this.status = "error";
      throw new Error("network error");
    }
    this.status = "loaded";
    return this;
  }
}

function fakeDocument() {
  const faces = new Set<unknown>();
  return {
    faces,
    fonts: {
      add: (face: unknown) => faces.add(face),
      delete: (face: unknown) => faces.delete(face),
      ready: Promise.resolve(),
    },
  };
}

const rule: FontFaceRule = {
  family: "Menbere",
  sources: [{ url: "/fonts/menbere.woff2", format: "woff2" }],
  weight: [100, 700],
  stretch: [75, 100],
  unicodeRange: "U+1200-137F",
};

let doc: ReturnType<typeof fakeDocument>;

beforeEach(() => {
  FakeFontFace.failing.clear();
  FakeFontFace.created = [];
  vi.stubGlobal("FontFace", FakeFontFace);
  doc = fakeDocument();
  vi.stubGlobal("document", doc);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createFontFace", () => {
  it("passes escaped sources and descriptors", () => {
    const face = createFontFace(rule) as unknown as FakeFontFace;
    expect(face.family).toBe("Menbere");
    expect(face.source).toBe('url("/fonts/menbere.woff2") format("woff2")');
    expect(face.descriptors).toEqual({
      style: "normal",
      display: "swap",
      weight: "100 700",
      stretch: "75% 100%",
      unicodeRange: "U+1200-137F",
    });
    const plain = createFontFace({
      family: "X",
      sources: [{ local: "X" }],
    }) as unknown as FakeFontFace;
    expect(plain.descriptors).toEqual({ style: "normal", display: "swap" });
  });
});

describe("loadFontFace", () => {
  it("adds the face to the document and resolves when loaded", async () => {
    const face = (await loadFontFace(rule)) as unknown as FakeFontFace;
    expect(face.status).toBe("loaded");
    expect(doc.faces.has(face)).toBe(true);
  });

  it("removes a face that fails, and reports the family", async () => {
    FakeFontFace.failing.add("Menbere");
    await expect(loadFontFace(rule, { document: doc as unknown as Document })).rejects.toThrow(
      'Couldn\'t load the font "Menbere".',
    );
    expect(doc.faces.size).toBe(0);
  });

  it("explains that server rendering can't load fonts", async () => {
    vi.stubGlobal("document", undefined);
    await expect(loadFontFace(rule)).rejects.toBeInstanceOf(EthiopicError);
    await expect(whenFontsReady()).rejects.toThrow(/on the client/);
  });
});

describe("createFontLoader", () => {
  it("loads each rule once, even when asked repeatedly", async () => {
    const loader = createFontLoader();
    const onLoad = vi.fn();
    loader.on("load", onLoad);
    const [a, b] = await Promise.all([loader.load(rule), loader.load({ ...rule })]);
    expect(a).toBe(b);
    expect(FakeFontFace.created).toHaveLength(1);
    expect(loader.isLoaded(rule)).toBe(true);
    expect(onLoad).toHaveBeenCalledOnce();
    await loader.loadAll([rule, { ...rule, style: "italic" }]);
    expect(FakeFontFace.created).toHaveLength(2);
  });

  it("forgets failures so a later request retries", async () => {
    const loader = createFontLoader({ document: doc as unknown as Document });
    const onError = vi.fn();
    loader.on("error", onError);
    FakeFontFace.failing.add("Menbere");
    await expect(loader.load(rule)).rejects.toThrow(EthiopicError);
    expect(onError).toHaveBeenCalledOnce();
    FakeFontFace.failing.clear();
    await expect(loader.load(rule)).resolves.toBeDefined();
    expect(FakeFontFace.created).toHaveLength(2);
  });

  it("removes its faces on dispose", async () => {
    const loader = createFontLoader();
    await loader.load(rule);
    expect(doc.faces.size).toBe(1);
    loader.dispose();
    expect(doc.faces.size).toBe(0);
    expect(loader.isLoaded(rule)).toBe(false);
  });

  it("waits for the document's fonts", async () => {
    await expect(whenFontsReady()).resolves.toBeUndefined();
  });
});
