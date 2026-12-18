# Ethiopic Web Toolkit Playground

A web app with five pages:

- **Fonts** (`index.html`) explores the fonts in [`@ethiopic/fonts`](../../packages/fonts). You can browse and filter the catalog, preview text at any size, weight, width and line height, and compare weights and the Latin and Ethiopic designs. You can also check which characters a font covers, read its licence obligations and copy ready-to-use CSS.
- **Typography** (`typography.html`) tries [`@ethiopic/typography`](../../packages/typography) on real Amharic and English text. You can pick a preset and change any setting for each script, and the preview updates. The page measures letter heights for the font pair and writes the code and CSS for the current settings.
- **Keyboard** (`keyboard.html`) types with the layouts in [`@ethiopic/keyboard`](../../packages/keyboard), in a text field and in an editable area. It shows each character typed with its code point, converts text with `convertText`, and charts every key of the layout.
- **Unicode** (`unicode.html`) inspects any text with [`@ethiopic/text-utils`](../../packages/text-utils): the name, category and details of each character, problems, normalization, Ethiopic numerals, words, sentences and script runs.
- **API** (`api.html`) calls the toolkit's functions on your own input, generates typography CSS for a preset, and writes ready-to-copy code for plain JavaScript, the custom element, React, Next.js, Vue and Nuxt (SRS §10.4).

```sh
pnpm --filter @ethiopic/playground dev       # development server
pnpm --filter @ethiopic/playground build     # production build in dist/
pnpm --filter @ethiopic/playground test:e2e  # Playwright tests against the production build
```

From the repository root, `pnpm playground` starts the development server.

The published playground is at <https://hailemariyam.github.io/ethiopic-web-toolkit/playground/>. To build it for a path other than the root, set `PLAYGROUND_BASE` (for example `PLAYGROUND_BASE=/ethiopic-web-toolkit/playground/`). The pages link to each other with relative URLs, so nothing else changes.

## Fonts page

| Panel              | Contents                                                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Fonts              | The catalog, filtered by category, language support, variable fonts and full Ethiopic coverage                                           |
| Preview            | Sample texts with sources (UDHR Article 1 in Amharic and English, mixed text, numerals, punctuation) or your own text, with its language |
| Weights            | Every weight the font offers                                                                                                             |
| Latin and Ethiopic | The same font's Latin and Ethiopic side by side, and on one line                                                                         |
| Characters         | Coverage per Unicode block, and a grid of every assigned character with missing ones marked                                              |
| About this font    | Measured metadata, languages, the Fontsource subset check and the sources the data was checked against                                   |
| Licence            | What the licence allows and requires, Reserved Font Names and an attribution notice                                                      |
| Use it             | Font stack, self-hosted `@font-face`, Fontsource and Google Fonts snippets, with copy buttons                                            |

Selecting a font updates the URL (`?font=menbere`), so a view can be shared. `?sample=` picks a sample text.

## Typography page

| Section          | Contents                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings         | Preset; body size and scale ratio; font, weight, line heights, spacing, emphasis and line breaking for Ethiopic and for Latin text; title and paragraph alignment |
| Preview          | UDHR Articles 1 and 3 in Amharic and English, with headings, mixed-language inline text, emphasis, links, a table and the classical wordspace text                |
| Letter heights   | The heights of Latin Z, Latin x and Ethiopic ን in the chosen fonts, for ELReq's "Zen" alignment                                                                   |
| About the preset | Its description and the reasons for its values                                                                                                                    |
| CSS and code     | The `createTypography` call for the current settings, the stylesheet, the variables alone, and any warnings                                                       |

`?preset=editorial` opens a preset. The preview is styled only by the stylesheet `@ethiopic/typography` generates, scoped to the preview and added as a constructed stylesheet, so it works under the CSP.

The sample texts are from the UDHR in XML project's plain-text files: [Amharic](https://efele.net/udhr/d/udhr_amh.txt) and [English](https://efele.net/udhr/d/udhr_eng.txt). `src/typography/sample.ts` records them exactly as published, wordspaces included.

## Keyboard page

| Section           | Contents                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| Keyboard          | The Ethiopic typing switch (a toggle button), the layout, its verification status, and paste conversion   |
| Try it            | A textarea and a contenteditable area, each with its own keyboard, and how typing behaves                 |
| Unicode           | Each character of the text typed last, with its code point and block, and the text as a JavaScript string |
| Convert text      | `convertText` on any text, updated as you type                                                            |
| Key chart         | Every consonant with its seven orders and labialized forms, lone vowels, punctuation and numerals         |
| About this layout | Description, languages, verification status and references                                                |

`?layout=` picks a layout. The editors set `lang="am"` and switch off autocapitalization, autocorrection and spell checking, which would change what the user types.

## Unicode page

| Section                      | Contents                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Options                      | Sample texts, the normalization form, ፡፡ repair, whether a period ends a sentence, the language tag for Ethiopic runs |
| Text                         | The text to inspect, and its counts: code points, UTF-16 units, user-perceived characters, scripts, words             |
| Characters                   | Each code point with its Unicode name (Ethiopic characters), General_Category, kind, vowel order, value, chart group  |
| Problems                     | What `validateEthiopicText` reports                                                                                   |
| Normalization                | `normalizeEthiopic` with the chosen options, and whether it changed the text                                          |
| Numerals                     | Every Ethiopic number in the text, and converters between digits and Ethiopic numerals                                |
| Words, sentences and scripts | `splitWords`, sentences, and script runs with their `lang`                                                            |

`?sample=` picks a sample (`mixed`, `marks`, `problems`, `numerals`). The page sends nothing anywhere: the text stays in the browser.

## API page

| Section                | Contents                                                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Settings               | Framework, package manager, keyboard layout, typography preset and language: the code on the page follows them             |
| Call a function        | 14 functions from `@ethiopic/keyboard` and `@ethiopic/text-utils`, each with a sample; the call and its result as you type |
| Add it to your project | The install command and the files to add, for the chosen framework                                                         |
| Typography CSS         | `createTypography` with the chosen preset, and its stylesheet                                                              |
| Package examples       | One short example per package                                                                                              |

`?fn=` and `?framework=` pick the function and the framework. `src/api/snippets.test.ts` parses every code snippet and checks that each name it imports is exported by its package.

## Fonts it serves

The playground serves every font from its own origin. It makes no third-party requests.

- **Fontsource WOFF2 subsets** for six families, imported from the npm packages at the versions the catalog measured. `src/fonts.test.ts` checks every installed file against the catalog's SHA-256.
- **SIL's own WOFF2 of Abyssinica SIL**, in `src/vendor/abyssinica-sil`. Abyssinica SIL has Reserved Font Names, and subsets don't keep its full character inventory, so the playground serves the authors' file unchanged. That directory's README records where the file came from and why.

## Security

The production build ships a strict Content Security Policy (`vite.config.ts`): scripts, styles and fonts from the same origin only, no inline code, and Trusted Types with no policies, so assigning an HTML string to `innerHTML` or any similar sink throws. The code builds every element with DOM methods (`src/dom.ts`), and ESLint bans the HTML-string APIs. URLs from font metadata become links only if they're `https:`.

## Tests

- `src/fonts.test.ts` (Vitest, Node): the bundled files are the measured ones, and the vendored Abyssinica SIL font matches SIL's release, has the same characters as the measured TTF and keeps its licence.
- `src/typography/*.test.ts` (Vitest): the sample texts and the settings-to-code conversion.
- `e2e/playground.spec.ts` (Playwright, run against `vite preview` so the CSP applies):
  - every web font loads from this origin, without console errors, CSP violations or third-party requests;
  - filters, controls, missing-character marks, `lang` attributes, licence notices and CSS copying behave as described;
  - the layout fits a 320 px screen;
  - axe finds no WCAG 2.2 A or AA violations, in light and dark mode.
- `e2e/typography.spec.ts` (Playwright) renders the generated stylesheet with real Amharic and English text:
  - the browser keeps every rule and declaration of every preset, under the CSP;
  - each script gets its own settings by `lang`, and inline elements keep their block's line height;
  - Chrome's own font report (DevTools protocol) shows which font drew each element (Chrome only);
  - emphasis follows the script, lines break after ፡ or anywhere with `break-all`, and text direction never changes;
  - browsers don't widen or stretch the Ethiopic wordspace for `word-spacing` or justification. These tests fail if that changes, so the docs can be updated;
  - the generated code and copy buttons work, the page fits a 320 px screen, and axe finds no violations.
- `e2e/keyboard.spec.ts` (Playwright) types into the keyboard page as a user would:
  - keystrokes convert in the textarea and the editable area, under the CSP, with one `input` event each;
  - typing composes with text before the caret, keeps the text after it, and replaces a selection;
  - Backspace deletes a syllable and undo steps back one keystroke (WebKit groups a Backspace with the keystroke before it);
  - paste is kept unless conversion is on; input method composition (through the DevTools protocol, Chrome only), dictation-style insertions and Ethiopic keystrokes pass through;
  - the Ethiopic/Latin switch, the Unicode panel, `convertText` and the chart work; the page fits a 320 px screen, and axe finds no violations.
- `e2e/unicode.spec.ts` (Playwright) checks the Unicode page: counts, character names, problems, normalization, numerals, words, sentences and script runs, under the CSP, at 320 px, and with axe in light and dark mode.
- `e2e/api.spec.ts` (Playwright) checks the API page: calls, errors, settings in the code, the address, copying, the CSP, 320 px and axe in light and dark mode.
- `src/api/snippets.test.ts` (Vitest): the integration code parses, and imports only names the packages export.
- `src/keyboard/characters.test.ts` (Vitest): the character descriptions of the Unicode panel.

The tests run in three projects: `chromium`, `firefox` and `webkit`. Locally the `chromium` project uses the installed Google Chrome; CI installs Playwright's Chromium, Firefox and WebKit. To run one engine, use `pnpm test:e2e --project=firefox` in `apps/playground`.
