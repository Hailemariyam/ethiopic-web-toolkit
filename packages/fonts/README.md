# @ethiopic/fonts

Ethiopic web fonts with data you can trust, and the code to use them: a font catalog, `@font-face` and font stack generation, Google Fonts and Fontsource sources, a browser font loader and a font file inspector. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Measured, not copied.** Each font's weights, axes, version and Ethiopic coverage are read from the font files themselves. Licences are checked against the licence files at the source.
- **Framework independent.** The catalog, CSS generation and inspector run in browsers, Node.js, workers and server-side rendering. Browser loading lives in a separate entry point, `@ethiopic/fonts/dom`.
- **No font files inside.** The package describes fonts and writes CSS. You choose where the files come from: your own server, Fontsource or Google Fonts.
- Depends only on `@ethiopic/core`. ESM, tree-shakeable, loadable with `require()` on Node.js 22.12+. In browsers it needs Chrome and Edge 85, Firefox 79 or Safari 14 ([browser support](../../docs/browser-support.md)).

```sh
pnpm add @ethiopic/fonts
```

For practical advice on choosing, hosting and licensing Ethiopic fonts, read the [font guide](../../docs/fonts.md). To see every font, try the [playground](../../apps/playground).

## The catalog

| Font                | Category   | Weights                   | Ethiopic characters¹       | Licence                                          |
| ------------------- | ---------- | ------------------------- | -------------------------- | ------------------------------------------------ |
| Noto Sans Ethiopic  | sans-serif | 100–900, width 62.5–100%  | 523 of 523                 | OFL 1.1                                          |
| Noto Serif Ethiopic | serif      | 100–900, width 62.5–100%  | 523 of 523                 | OFL 1.1                                          |
| Menbere             | sans-serif | 100–700                   | 523 of 523                 | OFL 1.1                                          |
| Abyssinica SIL      | serif      | 400                       | 523 of 523                 | OFL 1.1, Reserved Font Names “Abyssinica”, “SIL” |
| Hibur Mono          | monospace  | 400                       | 523 of 523²                | OFL 1.1                                          |
| Agbalumo            | display    | 400                       | 523 of 523                 | OFL 1.1                                          |
| Google Sans         | sans-serif | 400–700, upright + italic | 495 of 523 (no Extended-B) | OFL 1.1                                          |
| Kefa, Kefa III      | system     | Apple                     | not measured               | Bundled with macOS: don't redistribute           |
| Ebrima              | system     | Windows, installed        | not measured               | Bundled with Windows: don't redistribute         |
| Nyala               | system     | Windows, optional         | not measured               | Bundled with Windows: don't redistribute         |

1. Assigned code points in the five Ethiopic blocks of Unicode 17.0. All seven web fonts cover every base letter of Amharic, Tigrinya, Tigre and Blin, measured against the exemplar characters in Google's language data ([gflanguages](https://github.com/googlefonts/lang), which builds on CLDR). It has no exemplars for Ge'ez or Ethiopic-script Oromo, so those aren't claimed.
2. Hibur Mono also maps 61 code points Unicode hasn't assigned. Text shouldn't use them.

System fonts are listed so font stacks can name them. The toolkit never ships or links their files.

### How the data is verified

- **Font files** are the ones Google Fonts serves, downloaded from the [google/fonts](https://github.com/google/fonts) repository at pinned commits and checked against SHA-256 hashes. This package's own inspector reads them, and its results were cross-checked against [fontTools](https://github.com/fonttools/fonttools) for every file.
- **Licences** come from each font's `OFL.txt` at the same commit. Tests check the catalog's copyright notices against the notices inside the font files.
- **Release versions**: tests match each recorded upstream release to the version inside its files. For Abyssinica SIL and Hibur Mono, the release packages were downloaded and their TTFs are byte-identical to the measured files.
- **Fontsource subsets** are hash-pinned and measured against the originals: together they keep every Ethiopic character and all licence metadata, but drop 16 to 2,360 other characters.
- **System fonts** cite the vendors' own font lists.

`pnpm --filter @ethiopic/fonts measure:check` downloads everything again (into a local cache), verifies the hashes and fails if any measurement has changed.

### Finding fonts

```ts
import { FONT_FAMILIES, findFonts, getFontCatalog } from "@ethiopic/fonts";

findFonts(FONT_FAMILIES, { category: "serif", language: "ti" }).map((font) => font.family);
// ["Noto Serif Ethiopic", "Abyssinica SIL"]

const catalog = getFontCatalog();
catalog.getWebFont("menbere").weights; // [100, 200, 300, 400, 500, 600, 700]
catalog.find({ fullCoverage: false }).map((font) => font.id); // ["google-sans"]
catalog.find({ selfHostable: false }).map((font) => font.id); // ["kefa", "ebrima", "nyala"]
```

`FontQuery` accepts `kind`, `category`, `language`, `style`, `weight` (inside a variable font's range counts), `variable`, `selfHostable` and `fullCoverage`.

The catalog is a `@ethiopic/core` registry, so you can register your own fonts. Each definition is validated first (`validateFontFamily`). Font metadata is data, never code: nothing in it is evaluated, and every URL must use `https:`, so a definition can't smuggle a `javascript:` link into your UI.

## CSS

### Font stacks

List an installed Ethiopic font after your web font, so text stays Ethiopic while the web font loads or if it fails.

```ts
import { createFontStack, ETHIOPIC_SYSTEM_FALLBACKS } from "@ethiopic/fonts";

createFontStack(["Noto Sans Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"]);
// '"Noto Sans Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", sans-serif'
```

Names are quoted and escaped. Generic families (`sans-serif`, `system-ui`) stay unquoted, as CSS requires.

### Self-hosted `@font-face`

```ts
import { createFontFaces, getFontCatalog } from "@ethiopic/fonts";

const noto = getFontCatalog().getWebFont("noto-sans-ethiopic");
createFontFaces(noto, { files: [{ url: "/fonts/NotoSansEthiopic.woff2" }] });
```

```css
@font-face {
  font-family: "Noto Sans Ethiopic";
  font-style: normal;
  font-weight: 100 900;
  font-stretch: 62.5% 100%;
  font-display: swap;
  src: url("/fonts/NotoSansEthiopic.woff2") format("woff2");
  unicode-range: U+030E, U+1200-139F, U+2D80-2DDF, U+AB00-AB2F, U+1E7E0-1E7FF;
}
```

The weight and width ranges come from the catalog. `unicode-range` defaults to `ETHIOPIC_UNICODE_RANGE`, the five Ethiopic blocks plus U+030E, which Unicode also uses with Ethiopic. Latin text keeps your site's Latin font, and browsers download the file only for pages that contain Ethiopic text. Pass `unicodeRange: false` or your own range to change that, and `family` to declare a different name.

`createFontFaceRules` returns the same rules as data, for the browser loader or a CSS-in-JS library. `createFontFaceCss` writes a single rule from scratch. `createPreloadLinks` gives `<link rel="preload">` attributes (with `crossorigin`, which font preloads need).

### Fontsource and Google Fonts

```ts
import { createGoogleFontsUrl, getFontsourceImports, getFontCatalog } from "@ethiopic/fonts";

const menbere = getFontCatalog().getWebFont("menbere");
getFontsourceImports(menbere)?.family; // "Menbere Variable"
getFontsourceImports(menbere)?.files[0]?.specifier;
// "@fontsource-variable/menbere/files/menbere-ethiopic-wght-normal.woff2"

createGoogleFontsUrl([menbere]);
// "https://fonts.googleapis.com/css2?family=Menbere:wght@100..700&display=swap"
```

Google Fonts is a third-party request: each visitor's browser sends its IP address to Google. Self-hosting avoids that and works under a strict Content Security Policy.

## Loading fonts in the browser

`@ethiopic/fonts/dom` uses the CSS Font Loading API (`FontFace`), so it needs no inline styles and works under `style-src 'self'`.

```ts
import { createFontFaceRules, getFontCatalog } from "@ethiopic/fonts";
import { createFontLoader } from "@ethiopic/fonts/dom";

const noto = getFontCatalog().getWebFont("noto-sans-ethiopic");
const loader = createFontLoader();
loader.on("error", ({ rule }) => console.warn(`Couldn't load ${rule.family}`));
await loader.loadAll(createFontFaceRules(noto, { files: [{ url: notoUrl }] }));
```

The loader loads each rule once, however often it's asked, and forgets failures so a later request retries. `dispose()` removes its faces. `loadFontFace` loads a single rule, and `whenFontsReady` waits for `document.fonts.ready`. On the server these functions throw a clear error instead of touching `document`.

## Licences

```ts
import {
  canSelfHost,
  classifyLicense,
  createAttribution,
  mustRenameWhenModified,
} from "@ethiopic/fonts";

const abyssinica = getFontCatalog().get("abyssinica-sil")!;
classifyLicense(abyssinica.license); // ["redistributable", "attribution-required", "modification-permitted"]
mustRenameWhenModified(abyssinica); // true: "Abyssinica" and "SIL" are Reserved Font Names
canSelfHost(getFontCatalog().get("nyala")!); // false
createAttribution(abyssinica); // "Abyssinica SIL: Copyright (c) 2000-2024, SIL Global … Licensed under the SIL Open Font License 1.1 (https://openfontlicense.org)."
```

The licence classes follow SRS §8.4: `redistributable`, `use-only`, `attribution-required`, `modification-permitted` and `permission-required`.

Subsetting and format conversion create a Modified Version under the OFL (OFL-FAQ 2.5). A font with Reserved Font Names may only be served under its name unchanged: use the authors' own web fonts, which the catalog lists in `source.release.webFonts`, or rename your files. See the [font guide](../../docs/fonts.md#licences).

## Coverage

```ts
import {
  canRender,
  measureEthiopicCoverage,
  missingCharacters,
  parseExemplarCharacters,
} from "@ethiopic/fonts";

const googleSans = getFontCatalog().getWebFont("google-sans");
googleSans.coverage?.covered; // 495
googleSans.coverage?.blocks.find((block) => block.block === "ethiopic-extended-b")?.covered; // 0
```

`measureEthiopicCoverage` measures any set of code point ranges, for example from `inspectFont`. `missingCharacters` and `canRender` check a font against a language's exemplar characters or a piece of text.

## Inspecting font files

`@ethiopic/fonts/inspect` reads a font's names, weight class, italic and monospace flags, variation axes, glyph count and mapped code points. It reads TrueType and OpenType files, and WOFF and WOFF2 when you pass a decompressor. The package bundles none, to stay dependency-free.

```ts
import { readFile } from "node:fs/promises";
import { brotliDecompressSync, inflateSync } from "node:zlib";
import { measureEthiopicCoverage } from "@ethiopic/fonts";
import { inspectFont } from "@ethiopic/fonts/inspect";

const info = inspectFont(await readFile("MyFont.woff2"), {
  inflate: (data, size) => inflateSync(data, { maxOutputLength: size }),
  brotliDecompress: (data, size) => brotliDecompressSync(data, { maxOutputLength: size }),
});
info.familyName; // "My Font"
measureEthiopicCoverage(info.codePoints).covered;
```

The inspector treats files as untrusted. Every read is bounds-checked. It refuses cmap tables that would take unbounded work and files that claim to decompress to more than 64 MiB, and it passes decompressors the expected size so they can stop early. A damaged or unsupported file throws `FontParseError`, whose `reason` is `"malformed"` or `"unsupported-format"`.

## Preview text

`SAMPLE_TEXTS` holds texts for font previews, each with its source: Article 1 of the Universal Declaration of Human Rights in Amharic (with spaces, and with the traditional ፡ wordspace) and in English, mixed Amharic and English, Ethiopic numerals and punctuation. Every segment has a `lang` tag for the `lang` attribute. `getBlockCharacters(blockId)` lists the assigned characters of a block, for character grids.

## Updating the catalog

Curated facts (category, description, designers, licence, sources, distribution) live in `src/catalog/families.ts`. Everything measurable is generated into `src/catalog/measurements.generated.ts`:

1. Edit `families.ts`, and `scripts/data/sources.json` with the google/fonts commit, file names and SHA-256 hashes (and the hashes of the Fontsource files).
2. Run `pnpm --filter @ethiopic/fonts measure`.
3. Review the diff of the generated file, then run the tests: they cross-check names, copyright notices, versions and coverage.

## License

MIT for the code. The fonts keep their own licences, recorded in the catalog with each font.
