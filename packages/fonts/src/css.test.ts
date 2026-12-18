import { EthiopicError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { WEB_FONT_FAMILIES } from "./catalog/index.js";
import { ETHIOPIC_SYSTEM_FALLBACKS } from "./catalog/system.js";
import {
  createFontFaceCss,
  createFontFaces,
  createFontStack,
  createPreloadLinks,
  cssString,
  ETHIOPIC_UNICODE_RANGE,
  formatFromUrl,
  formatUnicodeRange,
  quoteFontFamily,
} from "./css.js";
import type { WebFontFamily } from "./types.js";

const font = (id: string) => WEB_FONT_FAMILIES.find((entry) => entry.id === id) as WebFontFamily;

describe("unicode-range", () => {
  it("covers U+030E and the five Ethiopic blocks, merging adjacent blocks", () => {
    expect(ETHIOPIC_UNICODE_RANGE).toBe(
      "U+030E, U+1200-139F, U+2D80-2DDF, U+AB00-AB2F, U+1E7E0-1E7FF",
    );
    expect(formatUnicodeRange([{ start: 0x41, end: 0x41 }])).toBe("U+0041");
  });
});

describe("font family names and stacks", () => {
  it("quotes names, escaping CSS string syntax, and leaves generic families bare", () => {
    expect(quoteFontFamily("Noto Sans Ethiopic")).toBe('"Noto Sans Ethiopic"');
    expect(quoteFontFamily(" Sans-Serif ")).toBe("sans-serif");
    expect(cssString('a"b\\c\nd')).toBe('"a\\"b\\\\c\\a d"');
    expect(() => quoteFontFamily("  ")).toThrow(EthiopicError);
  });

  it("builds a stack in order without duplicates", () => {
    expect(
      createFontStack([font("menbere"), "Menbere", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"]),
    ).toBe('"Menbere", "Kefa III", "Kefa", "Ebrima", "Nyala", sans-serif');
  });
});

describe("@font-face generation", () => {
  it("writes every descriptor", () => {
    expect(
      createFontFaceCss({
        family: "Noto Sans Ethiopic",
        sources: [{ local: "Noto Sans Ethiopic" }, { url: "/fonts/noto.woff2", format: "woff2" }],
        weight: [100, 900],
        stretch: [62.5, 100],
        display: "optional",
        unicodeRange: ETHIOPIC_UNICODE_RANGE,
      }),
    ).toBe(`@font-face {
  font-family: "Noto Sans Ethiopic";
  font-style: normal;
  font-weight: 100 900;
  font-stretch: 62.5% 100%;
  font-display: optional;
  src: local("Noto Sans Ethiopic"),
    url("/fonts/noto.woff2") format("woff2");
  unicode-range: U+030E, U+1200-139F, U+2D80-2DDF, U+AB00-AB2F, U+1E7E0-1E7FF;
}`);
  });

  it("keeps hostile names and URLs inside their strings", () => {
    const css = createFontFaceCss({
      family: 'x"; } body { background: red; } @font-face { font-family: "y',
      sources: [{ url: 'a.woff2") ; } * { color: red } /*\n</style><script>' }],
    });
    // Outside quoted strings, the rule must still be one block with no comment opener.
    const outside = css.replace(/"(?:\\.|[^"\\])*"/g, '""');
    expect(outside.match(/[{}]/g)).toEqual(["{", "}"]);
    expect(outside).not.toContain("/*");
    expect(css).not.toMatch(/<\/?(?:style|script)/i);
    expect(css).toContain("\\3c /style>");
    expect(cssString("a\u007fb")).toBe('"a\\7f b"');
  });

  it("validates sources and weights", () => {
    expect(() => createFontFaceCss({ family: "X", sources: [] })).toThrow(/at least one source/);
    expect(() => createFontFaceCss({ family: "X", sources: [{ url: " " }] })).toThrow(/empty/);
    expect(() => createFontFaceCss({ family: "X", sources: [{ url: "a" }], weight: 0 })).toThrow(
      /1 to 1000/,
    );
    expect(createFontFaceCss({ family: "X", sources: [{ url: "a" }], weight: 400 })).toContain(
      "font-weight: 400;",
    );
  });

  it("fills ranges and styles from the catalog for self-hosted files", () => {
    const noto = createFontFaces(font("noto-sans-ethiopic"), {
      files: [{ url: "/fonts/NotoSansEthiopic.woff2" }],
    });
    expect(noto).toContain('font-family: "Noto Sans Ethiopic";');
    expect(noto).toContain("font-weight: 100 900;");
    expect(noto).toContain("font-stretch: 62.5% 100%;");
    expect(noto).toContain(`unicode-range: ${ETHIOPIC_UNICODE_RANGE};`);

    const abyssinica = createFontFaces(font("abyssinica-sil"), {
      files: [{ url: "/fonts/abyssinica-subset.ttf" }],
      family: "Abyssinica Web Subset",
      unicodeRange: false,
      display: "fallback",
    });
    expect(abyssinica).toContain('font-family: "Abyssinica Web Subset";');
    expect(abyssinica).toContain("font-weight: 400;");
    expect(abyssinica).toContain('format("truetype")');
    expect(abyssinica).not.toContain("unicode-range");

    const googleSans = createFontFaces(font("google-sans"), {
      files: [
        { url: "/gs.woff2", style: "normal" },
        { url: "/gs-italic.woff2", style: "italic" },
      ],
      unicodeRange: "U+0041",
    });
    expect(googleSans.match(/@font-face/g)).toHaveLength(2);
    expect(googleSans).toContain("font-style: italic;");
    expect(googleSans).toContain("font-weight: 400 700;");
    expect(googleSans).toContain("unicode-range: U+0041;");
  });

  it("omits the weight when a static family offers several", () => {
    const multi = { ...font("abyssinica-sil"), weights: [400, 700] };
    expect(createFontFaces(multi, { files: [{ url: "/a.woff" }] })).not.toContain("font-weight");
  });
});

describe("helpers", () => {
  it("guesses formats from URLs", () => {
    expect(formatFromUrl("/a.woff2?v=2")).toBe("woff2");
    expect(formatFromUrl("/a.WOFF#x")).toBe("woff");
    expect(formatFromUrl("/a.ttf")).toBe("truetype");
    expect(formatFromUrl("/a.otf")).toBe("opentype");
    expect(formatFromUrl("/fonts/noto")).toBe("woff2");
  });

  it("creates CORS preload hints", () => {
    expect(
      createPreloadLinks([{ url: "/a.woff2" }, { url: "/b.ttf", format: "truetype" }]),
    ).toEqual([
      {
        rel: "preload",
        as: "font",
        href: "/a.woff2",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "preload", as: "font", href: "/b.ttf", type: "font/ttf", crossOrigin: "anonymous" },
    ]);
  });
});
