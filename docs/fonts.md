# Ethiopic fonts on the web

A practical guide to choosing, hosting, loading and licensing Ethiopic fonts, written for developers who add Ethiopic text to a site or application. The API is documented in the [`@ethiopic/fonts` README](../packages/fonts/README.md), and the [playground](../apps/playground) shows every font.

Every number below was measured from the font files by `@ethiopic/fonts` (see [how the data is verified](../packages/fonts/README.md#how-the-data-is-verified)), with fonts as of 2026-12-17.

## Choosing a font

| Use                                | Fonts                               | Why                                                                                 |
| ---------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------- |
| Interfaces, forms, dashboards      | Noto Sans Ethiopic, Menbere         | Sans-serif, variable weight. Noto Sans also has a width axis for dense tables.      |
| Documents, reports, long reading   | Noto Serif Ethiopic, Abyssinica SIL | Serif text faces. Abyssinica SIL has one weight: don't rely on bold.                |
| Code, data, aligned columns        | Hibur Mono                          | Monospaced Ethiopic and Latin.                                                      |
| Headings and display only          | Agbalumo                            | A display face: not for running text.                                               |
| Sites that already use Google Sans | Google Sans                         | Covers 495 of the 523 Ethiopic characters: Ethiopic Extended-B (Gurage) is missing. |

All seven fonts cover every base letter of Amharic, Tigrinya, Tigre and Blin. Six of them cover all 523 assigned Ethiopic characters of Unicode 17.0, including the Extended blocks, which add syllables for languages such as Me'en, Gamo-Gofa-Dawro, Basketo and Gurage. If your content includes Gurage languages, avoid Google Sans.

Every font covers Latin too, so one font can set mixed Amharic and English text. Check the pairing in the playground's "Latin and Ethiopic" panel: the Latin of some families (Hibur Mono, Agbalumo) has a strong character of its own.

## Hosting

| Option                    | Third-party requests | Works offline and on intranets | CSP                                               |
| ------------------------- | -------------------- | ------------------------------ | ------------------------------------------------- |
| Self-hosted files         | None                 | Yes                            | `font-src 'self'`                                 |
| Fontsource, via a bundler | None                 | Yes                            | `font-src 'self'`                                 |
| Google Fonts              | Yes, every page view | No                             | Needs `fonts.googleapis.com`, `fonts.gstatic.com` |

**Self-host when you can.** With Google Fonts, every visitor's browser contacts Google's servers, which see the visitor's IP address. Check your privacy obligations before using it. Government, banking and health systems often run on networks where external font hosts are blocked or unwanted, and self-hosting also keeps working there.

Where to get the files:

- **The authors' releases.** `source.release` in the catalog links each release package. Use these for fonts with Reserved Font Names (see [Licences](#licences)).
- **Fontsource npm packages.** `getFontsourceImports(font)` gives the package and file paths. The catalog records the version it measured, with each file's SHA-256.

## Loading fast

Ethiopic fonts are large: a font needs several hundred syllables, numerals and punctuation, often with variants for each.

| Font                | Ethiopic subset (WOFF2) | Whole font (TTF) |
| ------------------- | ----------------------- | ---------------- |
| Hibur Mono          | 38 KB                   | 205 KB           |
| Abyssinica SIL      | 71 KB                   | 262 KB           |
| Google Sans         | 244 KB (upright)        | 4,858 KB         |
| Agbalumo            | 255 KB                  | 1,676 KB         |
| Noto Serif Ethiopic | 304 KB, all weights     | 1,033 KB         |
| Noto Sans Ethiopic  | 323 KB, all weights     | 1,116 KB         |
| Menbere             | 672 KB, all weights     | 2,654 KB         |

The subsets are Fontsource's. The variable fonts carry every weight in one file, which beats several static files once you use more than one or two weights.

1. **Serve WOFF2.** It's supported by every current browser and is a fraction of the TTF size.
2. **Use `unicode-range`.** `createFontFaces` adds `ETHIOPIC_UNICODE_RANGE` by default. Browsers then download the Ethiopic file only for pages that contain Ethiopic text, and Latin text keeps your Latin font. With Fontsource's split files, declare each subset with its own range, as the playground does.
3. **Preload only what the first screen needs.** One preload for the body font's Ethiopic file, with `crossorigin` (`createPreloadLinks` adds it). Preloading every weight delays the rest of the page.
4. **Choose `font-display` deliberately.** `swap` (the default) shows text at once in a fallback font and swaps when the web font arrives. `optional` avoids the swap: the browser uses the web font only if it's ready almost immediately, so first visits may show the fallback.
5. **Put installed Ethiopic fonts in the stack.** Without one, a slow or failed font load can show boxes (tofu) instead of text on systems without an Ethiopic font.

   ```ts
   createFontStack(["Noto Sans Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"]);
   // '"Noto Sans Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", sans-serif'
   ```

   Ebrima is installed with Windows 10 and 11. Nyala is an optional Windows download (the Ethiopic Supplemental Fonts feature). Apple lists Kefa for macOS 15 and Kefa III for macOS 26.

6. **Avoid synthetic bold.** If a font has one weight, browsers imitate bold by thickening the outlines, which can fill in the small counters of Ethiopic letters. Use a font with real weights for bold text, or set `font-synthesis: none`.

## Licences

All seven web fonts use the [SIL Open Font License 1.1](https://openfontlicense.org/). You may use them on websites and in applications, self-host them, and modify them. Keep the copyright notice and licence with the files (the font files contain both, and `createAttribution` writes a notice for a credits page). You may not sell the fonts by themselves.

### Reserved Font Names

Abyssinica SIL reserves the names "Abyssinica" and "SIL". That matters for web fonts because subsetting a font or converting it to WOFF2 creates a Modified Version ([OFL-FAQ 2.5](https://openfontlicense.org/ofl-faq/)). A Modified Version may keep a reserved name only if it is functionally equivalent to the original, which starts with "the same full character inventory" (OFL-FAQ 2.7–2.8).

The toolkit measured this. Together, Fontsource's subsets of Abyssinica SIL keep every Ethiopic character, but drop 105 others: typographic spaces, joiners, variation selectors, the dotted circle (U+25CC), superscripts and some math symbols. SIL notes the same of the Google Fonts versions: they "may support fewer characters". So:

- **To self-host under the name "Abyssinica SIL"**, serve SIL's own web font, unchanged: `web/AbyssinicaSIL-Regular.woff2` in [the 2.300 release package](https://github.com/silnrsi/font-abyssinica/releases/tag/v2.300) (listed in the catalog as `source.release.webFonts`). SIL [describes these files](https://software.sil.org/fonts/webfonts/) as made for copying to your server.
- **If you subset or convert it yourself**, give the result a different name, in the font and in your CSS.
- **Google Fonts** serves Abyssinica SIL itself, and SIL's web font page points to it as a source.

The other six fonts have no Reserved Font Names, so their Fontsource subsets can be self-hosted under their own names.

### System fonts

Kefa, Ebrima and Nyala are licensed with the operating system. Microsoft's [font redistribution FAQ](https://learn.microsoft.com/typography/fonts/font-faq) says that redistributing fonts supplied with Windows "is generally not allowed", and that converting them to other formats doesn't change that. Name system fonts in font stacks, and never host or ship their files. `canSelfHost` returns `false` for them.

## Checking a font that isn't in the catalog

`@ethiopic/fonts/inspect` reads any TTF, OTF, WOFF or WOFF2 file:

```ts
import { readFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { measureEthiopicCoverage } from "@ethiopic/fonts";
import { inspectFont } from "@ethiopic/fonts/inspect";

const info = inspectFont(await readFile("Candidate.woff2"), {
  brotliDecompress: (data, size) => brotliDecompressSync(data, { maxOutputLength: size }),
});
const coverage = measureEthiopicCoverage(info.codePoints);
console.log(coverage.covered, coverage.total, coverage.unassignedMapped);
```

- `covered` below `total` means missing characters. `coverage.blocks` shows which blocks they're in.
- `unassignedMapped` above 0 means the font draws code points Unicode hasn't assigned. That usually comes from an older private encoding. Text must not use them: a later Unicode version may assign them to other characters.
- `missingCharacters(info.codePoints, parseExemplarCharacters(…))` checks a language's alphabet. The exemplar characters the catalog uses for Amharic, Tigrinya, Tigre and Blin are in `packages/fonts/scripts/data/exemplars.json`, from Google's language data (built on CLDR).
- Fonts that map Ethiopic syllables onto Latin code points (legacy encodings) show almost no Ethiopic coverage. The toolkit supports Unicode only.

## Language tags

Mark Ethiopic text with its language (`lang="am"`, `lang="ti"`), including short phrases inside English pages. Browsers use the tag to choose fonts and hyphenation, and screen readers to choose a voice. See [accessibility](../standards/accessibility/README.md).
