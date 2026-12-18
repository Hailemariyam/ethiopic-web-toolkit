import type { FontFaceRule, WebFontFamily } from "@ethiopic/fonts";
import { createFontFaceRules, getFontsourceImports } from "@ethiopic/fonts";

import googleSansEthiopicItalic from "@fontsource-variable/google-sans/files/google-sans-ethiopic-wght-italic.woff2?url";
import googleSansEthiopic from "@fontsource-variable/google-sans/files/google-sans-ethiopic-wght-normal.woff2?url";
import googleSansLatinExtItalic from "@fontsource-variable/google-sans/files/google-sans-latin-ext-wght-italic.woff2?url";
import googleSansLatinExt from "@fontsource-variable/google-sans/files/google-sans-latin-ext-wght-normal.woff2?url";
import googleSansLatinItalic from "@fontsource-variable/google-sans/files/google-sans-latin-wght-italic.woff2?url";
import googleSansLatin from "@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2?url";
import menbereEthiopic from "@fontsource-variable/menbere/files/menbere-ethiopic-wght-normal.woff2?url";
import menbereLatinExt from "@fontsource-variable/menbere/files/menbere-latin-ext-wght-normal.woff2?url";
import menbereLatin from "@fontsource-variable/menbere/files/menbere-latin-wght-normal.woff2?url";
import notoSansEthiopic from "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-ethiopic-standard-normal.woff2?url";
import notoSansLatinExt from "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-latin-ext-standard-normal.woff2?url";
import notoSansLatin from "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-latin-standard-normal.woff2?url";
import notoSerifEthiopic from "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-ethiopic-standard-normal.woff2?url";
import notoSerifLatinExt from "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-latin-ext-standard-normal.woff2?url";
import notoSerifLatin from "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-latin-standard-normal.woff2?url";
import agbalumoEthiopic from "@fontsource/agbalumo/files/agbalumo-ethiopic-400-normal.woff2?url";
import agbalumoLatinExt from "@fontsource/agbalumo/files/agbalumo-latin-ext-400-normal.woff2?url";
import agbalumoLatin from "@fontsource/agbalumo/files/agbalumo-latin-400-normal.woff2?url";
import hiburMonoEthiopic from "@fontsource/hibur-mono/files/hibur-mono-ethiopic-400-normal.woff2?url";
import hiburMonoLatinExt from "@fontsource/hibur-mono/files/hibur-mono-latin-ext-400-normal.woff2?url";
import hiburMonoLatin from "@fontsource/hibur-mono/files/hibur-mono-latin-400-normal.woff2?url";
import abyssinicaSil from "./vendor/abyssinica-sil/AbyssinicaSIL-Regular.woff2?url";

/**
 * The Fontsource files the playground serves, by the specifier `getFontsourceImports` gives.
 * Static imports let Vite fingerprint and emit exactly these files. `fonts.test.ts` checks that
 * this list matches the catalog and that the installed files are the ones that were measured.
 */
export const FONTSOURCE_URLS: Readonly<Record<string, string>> = {
  "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-ethiopic-standard-normal.woff2":
    notoSansEthiopic,
  "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-latin-standard-normal.woff2":
    notoSansLatin,
  "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-latin-ext-standard-normal.woff2":
    notoSansLatinExt,
  "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-ethiopic-standard-normal.woff2":
    notoSerifEthiopic,
  "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-latin-standard-normal.woff2":
    notoSerifLatin,
  "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-latin-ext-standard-normal.woff2":
    notoSerifLatinExt,
  "@fontsource-variable/menbere/files/menbere-ethiopic-wght-normal.woff2": menbereEthiopic,
  "@fontsource-variable/menbere/files/menbere-latin-wght-normal.woff2": menbereLatin,
  "@fontsource-variable/menbere/files/menbere-latin-ext-wght-normal.woff2": menbereLatinExt,
  "@fontsource/hibur-mono/files/hibur-mono-ethiopic-400-normal.woff2": hiburMonoEthiopic,
  "@fontsource/hibur-mono/files/hibur-mono-latin-400-normal.woff2": hiburMonoLatin,
  "@fontsource/hibur-mono/files/hibur-mono-latin-ext-400-normal.woff2": hiburMonoLatinExt,
  "@fontsource/agbalumo/files/agbalumo-ethiopic-400-normal.woff2": agbalumoEthiopic,
  "@fontsource/agbalumo/files/agbalumo-latin-400-normal.woff2": agbalumoLatin,
  "@fontsource/agbalumo/files/agbalumo-latin-ext-400-normal.woff2": agbalumoLatinExt,
  "@fontsource-variable/google-sans/files/google-sans-ethiopic-wght-normal.woff2":
    googleSansEthiopic,
  "@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2": googleSansLatin,
  "@fontsource-variable/google-sans/files/google-sans-latin-ext-wght-normal.woff2":
    googleSansLatinExt,
  "@fontsource-variable/google-sans/files/google-sans-ethiopic-wght-italic.woff2":
    googleSansEthiopicItalic,
  "@fontsource-variable/google-sans/files/google-sans-latin-wght-italic.woff2":
    googleSansLatinItalic,
  "@fontsource-variable/google-sans/files/google-sans-latin-ext-wght-italic.woff2":
    googleSansLatinExtItalic,
};

/**
 * Families whose licence reserves their names are served from the authors' own web fonts:
 * Fontsource's subsets are Modified Versions, which may not use a Reserved Font Name
 * (see src/vendor/abyssinica-sil/README.md).
 */
export const AUTHOR_WEB_FONTS: Readonly<Record<string, string>> = {
  "abyssinica-sil": abyssinicaSil,
};

// unicode-range values of Fontsource's latin and latin-ext subsets, from the packages' CSS.
export const LATIN_RANGE =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
export const LATIN_EXT_RANGE =
  "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF";

const SUBSET_RANGES = { ethiopic: "ethiopic", latin: LATIN_RANGE, "latin-ext": LATIN_EXT_RANGE };

/** The faces to load for a web font: one per file, each limited to its subset's characters. */
export function fontFaceRules(font: WebFontFamily): FontFaceRule[] {
  const authorFile = AUTHOR_WEB_FONTS[font.id];
  if (authorFile) {
    // The whole font in one file: no unicode-range needed.
    return createFontFaceRules(font, {
      files: [{ url: authorFile, format: "woff2" }],
      unicodeRange: false,
    });
  }
  const imports = getFontsourceImports(font);
  if (!imports) return [];
  return imports.files.flatMap((file) => {
    const url = FONTSOURCE_URLS[file.specifier];
    if (!url) throw new Error(`The playground doesn't bundle ${file.specifier}.`);
    return createFontFaceRules(font, {
      files: [{ url, format: "woff2", style: file.style }],
      unicodeRange: SUBSET_RANGES[file.subset],
    });
  });
}
