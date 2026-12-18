import { EthiopicError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { WEB_FONT_FAMILIES } from "./catalog/index.js";
import { createGoogleFontsUrl, getFontsourceImports } from "./sources.js";
import type { WebFontFamily } from "./types.js";

const font = (id: string) => WEB_FONT_FAMILIES.find((entry) => entry.id === id) as WebFontFamily;

describe("createGoogleFontsUrl", () => {
  it("requests the whole weight range of variable fonts", () => {
    expect(createGoogleFontsUrl([font("noto-sans-ethiopic")])).toBe(
      "https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@100..900&display=swap",
    );
  });

  it("requests static regular fonts without an axis list", () => {
    expect(
      createGoogleFontsUrl([font("abyssinica-sil"), font("menbere")], { display: "optional" }),
    ).toBe(
      "https://fonts.googleapis.com/css2?family=Abyssinica+SIL&family=Menbere:wght@100..700&display=optional",
    );
  });

  it("adds italic tuples, or drops them when only upright is wanted", () => {
    expect(createGoogleFontsUrl([font("google-sans")])).toBe(
      "https://fonts.googleapis.com/css2?family=Google+Sans:ital,wght@0,400..700;1,400..700&display=swap",
    );
    expect(createGoogleFontsUrl([font("google-sans")], { styles: ["normal"] })).toBe(
      "https://fonts.googleapis.com/css2?family=Google+Sans:wght@400..700&display=swap",
    );
  });

  it("lists static weights and encodes text subsets", () => {
    const bold = { ...font("abyssinica-sil"), weights: [400, 700] };
    expect(createGoogleFontsUrl([bold], { text: "ኢትዮጵያ" })).toBe(
      "https://fonts.googleapis.com/css2?family=Abyssinica+SIL:wght@400;700&display=swap&text=%E1%8A%A2%E1%89%B5%E1%8B%AE%E1%8C%B5%E1%8B%AB",
    );
  });

  it("refuses families Google Fonts doesn't serve", () => {
    const custom = { ...font("menbere"), distribution: {} };
    expect(() => createGoogleFontsUrl([custom])).toThrow(EthiopicError);
  });
});

describe("getFontsourceImports", () => {
  it("lists package specifiers for bundlers", () => {
    const imports = getFontsourceImports(font("menbere"));
    expect(imports?.family).toBe("Menbere Variable");
    expect(imports?.files[0]).toEqual({
      subset: "ethiopic",
      style: "normal",
      path: "files/menbere-ethiopic-wght-normal.woff2",
      specifier: "@fontsource-variable/menbere/files/menbere-ethiopic-wght-normal.woff2",
      sha256: "c92f6b75fea08ac7b9066236470fdadf93502be5c65950f69d41996e1f98bd3c",
      bytes: 688468,
    });
    expect(getFontsourceImports({ ...font("menbere"), distribution: {} })).toBeUndefined();
  });
});
