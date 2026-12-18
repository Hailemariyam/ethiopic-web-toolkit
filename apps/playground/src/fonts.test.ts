// Checks the font files the playground bundles against the catalog: what it serves must be
// exactly what @ethiopic/fonts measured, and every licence condition must hold.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";
import { WEB_FONT_FAMILIES, getFontsourceImports } from "@ethiopic/fonts";
import { inspectFont } from "@ethiopic/fonts/inspect";
import { describe, expect, it } from "vitest";
import { AUTHOR_WEB_FONTS, FONTSOURCE_URLS, fontFaceRules } from "./fonts.js";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const brotliDecompress = (data: Uint8Array, size: number) =>
  brotliDecompressSync(data, { maxOutputLength: size });

describe("bundled Fontsource files", () => {
  it("are the catalog's files, for every family not served from the authors' files", () => {
    const expected = WEB_FONT_FAMILIES.filter((font) => !AUTHOR_WEB_FONTS[font.id]).flatMap(
      (font) => getFontsourceImports(font)?.files.map((file) => file.specifier) ?? [],
    );
    expect(Object.keys(FONTSOURCE_URLS).sort()).toEqual(expected.sort());
  });

  it("are installed at the measured versions, byte for byte", () => {
    for (const font of WEB_FONT_FAMILIES) {
      const fontsource = font.distribution?.fontsource;
      if (!fontsource) continue;
      const manifest = JSON.parse(
        readFileSync(require.resolve(`${fontsource.package}/package.json`), "utf8"),
      ) as { version: string };
      expect(manifest.version, fontsource.package).toBe(fontsource.version);
      for (const file of fontsource.files) {
        const bytes = readFileSync(require.resolve(`${fontsource.package}/${file.path}`));
        expect(sha256(bytes), file.path).toBe(file.sha256);
      }
    }
  });
});

describe("Abyssinica SIL", () => {
  const font = WEB_FONT_FAMILIES.find((entry) => entry.id === "abyssinica-sil");
  const bytes = readFileSync(join(here, "vendor/abyssinica-sil/AbyssinicaSIL-Regular.woff2"));

  it("is SIL's own WOFF2 from the 2.300 release, unchanged", () => {
    expect(sha256(bytes)).toBe("761d4a8233027bdb6c78fb0602063b68d8b8499037847d2300d2d298006b4f11");
    expect(font?.source?.release?.webFonts).toContain(
      "AbyssinicaSIL-2.300/web/AbyssinicaSIL-Regular.woff2",
    );
  });

  it("has the same characters, names and licence as the TTF the catalog measured", () => {
    const info = inspectFont(bytes, { brotliDecompress });
    const measured = font?.files?.[0];
    expect(info.familyName).toBe(font?.family);
    expect(info.names.version).toBe(measured?.version);
    expect(info.codePoints.reduce((sum, range) => sum + range.end - range.start + 1, 0)).toBe(
      measured?.codePointCount,
    );
    expect(info.names.copyright).toContain("SIL Global");
    expect(info.names.licenseUrl).toMatch(/openfontlicense\.org/);
  });

  it("ships with its licence text", () => {
    const license = readFileSync(join(here, "vendor/abyssinica-sil/OFL.txt"), "utf8");
    expect(license).toContain('with Reserved Font Names "Abyssinica" and "SIL"');
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });
});

describe("font face rules", () => {
  it("serve every family with reserved names from the authors' files", () => {
    for (const font of WEB_FONT_FAMILIES) {
      if (font.license.reservedFontNames.length > 0)
        expect(AUTHOR_WEB_FONTS[font.id]).toBeDefined();
    }
  });

  it("cover each family's styles, limiting subsets to their characters", () => {
    for (const font of WEB_FONT_FAMILIES) {
      const rules = fontFaceRules(font);
      expect(rules.length, font.id).toBeGreaterThan(0);
      expect(new Set(rules.map((rule) => rule.style))).toEqual(new Set(font.styles));
      for (const rule of rules) {
        expect(rule.family).toBe(font.family);
        expect(rule.sources[0]).toMatchObject({ format: "woff2" });
        if (!AUTHOR_WEB_FONTS[font.id]) expect(rule.unicodeRange).toBeTruthy();
      }
    }
  });
});
