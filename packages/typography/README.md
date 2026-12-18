# @ethiopic/typography

Typography for pages that mix Ethiopic and Latin text. You get separate Ethiopic and Latin settings, six presets, CSS custom properties, and a stylesheet that applies the right settings to each element's `lang`. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Two scripts, one configuration.** Ethiopic syllables are about as tall as Latin capitals, so Ethiopic text needs more line height than Latin text. Font, weight, line height, spacing, line breaking, emphasis and heading settings can all differ by script.
- **Chosen by language.** The stylesheet picks settings from `lang` attributes. Mixed text keeps its direction: nothing sets `direction` or `unicode-bidi`.
- **Framework independent.** It generates CSS text and never touches the DOM. It runs in browsers, Node.js, workers and build scripts. Depends on `@ethiopic/core` and `@ethiopic/fonts`. ESM, tree-shakeable.
- **Safe to generate from user input.** Options are validated and font names are escaped. Every selector has zero specificity, and the output works under a strict Content Security Policy.

```sh
pnpm add @ethiopic/typography
```

The [typography guide](../../docs/typography.md) explains the presets and their sources, mixed-language markup and what browsers do with Ethiopic text. The [playground](../../apps/playground) lets you try every setting on real Amharic and English text.

## Quick start

```ts
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({
  latin: { family: "Inter", weight: 400 },
  ethiopic: { family: "Noto Sans Ethiopic", weight: 400 },
  lineHeight: { ethiopic: 1.8, latin: 1.5 },
});

typography.toCss();
```

```css
:root {
  --ethiopic-font-family:
    "Noto Sans Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", "Inter", sans-serif;
  --latin-font-family:
    "Inter", "Noto Sans Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", sans-serif;
  --ethiopic-font-weight: 400;
  --latin-font-weight: 400;
  --ethiopic-line-height: 1.8;
  --latin-line-height: 1.5;
  /* … 20 more script variables, the size scale and heading sizes */
}
```

Each font stack lists its own script's font and fallbacks, then the other script's, then a generic family. The Ethiopic fallbacks are the Ethiopic fonts that come with macOS and Windows. A Latin font has no Ethiopic letters, so an Amharic word inside English text still finds an Ethiopic font, and so does text shown before the web font has loaded.

## Applying the settings

`toCss()` gives the variables alone, for your own rules to use. `toStylesheet()` also gives the rules that apply them by language:

```ts
// At build time: write a .css file.
await writeFile("typography.css", typography.toStylesheet());
```

In the browser, `adoptTypographyStylesheet` from `@ethiopic/typography/dom` adds the stylesheet to the page and keeps it updatable:

```ts
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";

const adopted = adoptTypographyStylesheet(typography);
adopted.update(createTypography({ preset: "editorial" }));
adopted.remove();
```

It takes the options of `toStylesheet()`, plus `root`, a shadow root to style instead of the document, and `nonce`. The stylesheet is a constructed stylesheet (`adoptedStyleSheets`), which works under a Content Security Policy without `'unsafe-inline'`. Where constructed stylesheets aren't supported (Safari before 16.4, Firefox before 101), it falls back to a `<style>` element, which then needs `nonce`. Without a document, during server rendering, it throws: put `toStylesheet()` in a `<style>` element there instead. [`@ethiopic/react`](../react/README.md) and [`@ethiopic/vue`](../vue/README.md) wrap it as `useTypographyStylesheet`.

Then mark languages up as you would anyway (WCAG 2.2 SC 3.1.1 and 3.1.2):

```html
<html lang="am">
  <p>እያንዳንዱ ሰው የመኖር፣ በነጻነትና በሰላም የመኖሩ መጠበቅ መብት አለው።</p>
  <p lang="en">Everyone has the right to life, liberty and the security of person.</p>
  <p>ይህ ጽሑፍ ከ<abbr lang="en">UDHR</abbr> የተወሰደ ነው።</p>
</html>
```

### What the stylesheet sets

| Where                                 | What                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Every element with a `lang` attribute | Font family, letter and word spacing, `word-break`, `font-synthesis-*`, underline offset                                  |
| Block elements with `lang`, and root  | Weight and line height (`p`, `div`, `li`, `td`, `blockquote` and the others in `BLOCK_ELEMENTS`)                          |
| `body` (or the scope)                 | Font size; kerning and tabular digits if set                                                                              |
| `h1`–`h6`                             | Size from the scale; weight and line height of the script they're in; h1 and h2 centered if `headings.titleAlign` says so |
| `b`, `strong`, `em`                   | Bold weight of their script; emphasis style per script                                                                    |
| `a`, `u`, `ins`                       | Underline thickness of their script                                                                                       |
| `p`, `li`, `dd`, `blockquote`         | `textAlign`, when it isn't `start`                                                                                        |
| `table`                               | Tabular digits, with `tabularNumbers: "tables"`                                                                           |

An inline element such as `<span lang="en">` switches to the other script's fonts and spacing but keeps the line height and weight of the block around it. Lines in a paragraph stay evenly spaced, and an English word in a bold heading stays bold.

Every selector is wrapped in `:where()`, so it has zero specificity and any rule of yours overrides it. Unlayered rules win over rules in cascade layers. If your own base styles are in a layer, pass `layer` and put the typography layer before yours.

| Option     | Default | Effect                                                                                      |
| ---------- | ------- | ------------------------------------------------------------------------------------------- |
| `scope`    | `:root` | A selector to confine everything to, such as `#article` or `.prose`                         |
| `layer`    | none    | Wrap the stylesheet in `@layer name { … }`                                                  |
| `prefix`   | none    | Prefix custom property names: `eth` gives `--eth-ethiopic-font-family`                      |
| `elements` | `true`  | `false` leaves out the element rules: headings, bold, emphasis, links, alignment and tables |

## Options

Everything is optional. A value not given comes from the preset, and anything the preset leaves out comes from `general-web`.

| Option                         | Values                                                                                  | `general-web`                  |
| ------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------ |
| `preset`                       | a registered preset id                                                                  | `general-web`                  |
| `ethiopic`, `latin`            | per-script settings, below                                                              |                                |
| `lineHeight`                   | 1–3, or `{ ethiopic, latin }`                                                           | 1.8 / 1.5                      |
| `letterSpacing`, `wordSpacing` | a number (em), a length in em, rem, px, ch or ex, or `normal`; or `{ ethiopic, latin }` | `normal`                       |
| `fontSize.base`                | body size in rem, 0.5–4                                                                 | 1                              |
| `fontSize.ratio`               | ratio between scale steps, 1–2                                                          | 1.2                            |
| `headings.titleAlign`          | `start`, `center` (h1 and h2)                                                           | `start`                        |
| `textAlign`                    | `start`, `end`, `center`, `justify`                                                     | `start`                        |
| `measure`                      | line length in `ch`, 20–120, as `--measure`                                             | none                           |
| `tabularNumbers`               | `none`, `tables`, `all`                                                                 | `none`                         |
| `kerning`                      | `auto`, `normal`, `none`                                                                | `auto`                         |
| `languages`                    | BCP 47 tags that get the Ethiopic settings                                              | the core languages, `und-Ethi` |

Per script (`ethiopic: { … }`, `latin: { … }`):

| Option                         | Values                                                                  | Ethiopic / Latin default            |
| ------------------------------ | ----------------------------------------------------------------------- | ----------------------------------- |
| `family`                       | a font family name                                                      | Noto Sans Ethiopic for both         |
| `fallbacks`                    | up to 20 names, tried after `family`                                    | `ETHIOPIC_SYSTEM_FALLBACKS` / none  |
| `generic`                      | `sans-serif`, `serif`, `monospace`, `system-ui` and the other generics  | from the catalog, else the preset's |
| `weight`, `boldWeight`         | 1–1000                                                                  | 400, 700                            |
| `lineHeight`                   | 1–3                                                                     | 1.8 / 1.5                           |
| `letterSpacing`, `wordSpacing` | as above                                                                | `normal`                            |
| `wordBreak`                    | `normal`, `break-all`                                                   | `normal`                            |
| `emphasis`                     | `italic`, `bold`, `underline`                                           | `italic`                            |
| `synthesis`                    | `{ weight, style }`: may the browser fake bold or italic                | both `true`                         |
| `underline`                    | `{ thickness, offset }`: a length or `auto`; thickness also `from-font` | `auto`                              |
| `headings`                     | `{ weight, lineHeight }`                                                | 700, 1.4 / 700, 1.2                 |

A per-script value can be given at the top level or inside the script, but not both. `generic` follows the font: a serif font from the catalog gets `serif`.

Font sizes form a modular scale: `--font-size-xs` to `--font-size-4xl` around `base`, and `--font-size-h1` (4xl) to `--font-size-h6` (base). They're in rem, so the reader's browser font size setting still applies (WCAG 2.2 SC 1.4.4).

```ts
import { createFontSizeScale } from "@ethiopic/typography";

createFontSizeScale(1, 1.25).xl; // "1.5625rem"
```

## Presets

| Preset                     | Font                | Body size, ratio | Line height¹ | Emphasis² | Titles   | Measure | Tabular digits |
| -------------------------- | ------------------- | ---------------- | ------------ | --------- | -------- | ------- | -------------- |
| `general-web`              | Noto Sans Ethiopic  | 1rem, 1.2        | 1.8 / 1.5    | italic    | start    | none    | no             |
| `government-documents`     | Noto Sans Ethiopic  | 1.125rem, 1.25   | 1.9 / 1.6    | bold      | centered | 70ch    | no             |
| `administrative-dashboard` | Noto Sans Ethiopic  | 0.875rem, 1.125  | 1.7 / 1.5    | italic    | start    | none    | in tables      |
| `educational`              | Noto Sans Ethiopic  | 1.25rem, 1.2     | 1.9 / 1.6    | bold      | start    | 60ch    | no             |
| `editorial`                | Noto Serif Ethiopic | 1.125rem, 1.25   | 1.85 / 1.6   | bold      | centered | 70ch    | no             |
| `formal-reports`           | Noto Serif Ethiopic | 1rem, 1.2        | 1.8 / 1.5    | bold      | centered | 80ch    | in tables      |

1. Ethiopic / Latin body text.
2. Of Ethiopic text. Latin emphasis stays italic.

Presets are starting points, not rules (SRS §9.2): any option overrides them. Each preset has a `description` and a `rationale` that gives its sources. The [guide](../../docs/typography.md#presets) explains each one.

```ts
import { createTypography, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";

createTypography({ preset: "editorial", ethiopic: { lineHeight: 2 } });
TYPOGRAPHY_PRESETS.map((preset) => preset.name);
```

Presets live in a `@ethiopic/core` registry, so you can add your own. Each one is validated when it's registered:

```ts
import { createTypography, getPresetRegistry } from "@ethiopic/typography";

getPresetRegistry().register({
  id: "ministry",
  name: "Ministry website",
  description: "Our ministry's public site.",
  options: {
    ethiopic: { family: "Menbere" },
    latin: { family: "Menbere" },
    fontSize: { base: 1.125 },
  },
  rationale: ["Menbere matches the printed letterhead."],
});
createTypography({ preset: "ministry" });
```

For an isolated set, use `createPresetRegistry({ builtIns: false })` and pass it as `createTypography(options, { presets })`.

## Languages

Text gets the Ethiopic settings when its language is in `languages`, matched as CSS `:lang()` matches: `am` covers `am-ET`. The defaults are the languages in the core registry (`am`, `ti`, `gez`, `tig`, `byn`, `om-Ethi`) and `und-Ethi`, for Ethiopic text in no particular language. Everything else gets the Latin settings, including Latin transliterations such as `am-Latn`.

```ts
import { defaultEthiopicLanguages } from "@ethiopic/typography";

typography.scriptFor("ti-ER"); // "ethiopic"
typography.scriptFor("am-Latn"); // "latin"
typography.scriptFor("en"); // "latin"

// `languages` replaces the list. To add Sebat Bet Gurage:
createTypography({ languages: [...defaultEthiopicLanguages(), "sgw"] });
```

Tags are matched as written. `amh` isn't treated as `am`, because CSS doesn't treat it that way either.

## Settings outside CSS

For canvas, SVG, PDF generation or e-mail, get the settings as values:

```ts
typography.styleForLanguage("en");
// { script: "latin", fontFamily: '"Inter", "Noto Sans Ethiopic", …, sans-serif',
//   fontWeight: 400, fontWeightBold: 700, lineHeight: 1.5,
//   letterSpacing: "normal", wordSpacing: "normal", wordBreak: "normal" }

typography.fontStack("ethiopic");
typography.variables(); // { "--ethiopic-font-family": "…", … }
typography.config; // every resolved setting, frozen
```

The free functions `createTypographyCss`, `createTypographyVariables`, `createTypographyStylesheet`, `fontStackFor` and `scriptStyle` accept `typography.config`, and only a config made by `createTypography`. A hand-built object is rejected, so nothing unvalidated reaches the CSS.

## Errors and warnings

Invalid options throw a `ValidationError` from `@ethiopic/core` that lists every problem:

```ts
createTypography({ lineHeight: 5, ethiopic: { famly: "Menbere" } });
// ValidationError: Typography options is invalid:
//   - ethiopic.famly: is not a known option (expected one of: family, fallbacks, …)
//   - lineHeight: must be a number from 1 to 3, got 5
```

`validateTypographyOptions(value)` returns the same issues without throwing, for settings forms. An unknown preset throws an `EthiopicError` with the code `UNKNOWN_ID`.

`warnings` lists settings that are valid but may not render as intended: a weight the catalog font doesn't have, and justified text.

```ts
createTypography({ ethiopic: { family: "Abyssinica SIL" } }).warnings;
// ["Abyssinica SIL has no weight 700: browsers will use the nearest weight or fake bold for ethiopic text."]
```

## Security

- Options are checked against a fixed list of keys, ranges and keywords. Unknown keys, including `__proto__`, are errors.
- Font names are quoted and escaped. A name can't close the declaration or rule it's in, start a comment or contain control characters.
- `scope`, `layer` and `prefix` are checked before use. A scope containing `{`, `}`, `;`, `@`, `<`, `\`, a comment or a top-level comma is rejected.
- The output is CSS text only. It has no `url()`, `@import` or expressions, and it never needs inline `style` attributes.

## Browser support

The package's code needs Chrome and Edge 85, Firefox 79 or Safari 14 ([browser support table](../../docs/browser-support.md)). The stylesheet it generates needs `:where()`, `:is()`, `:not()` with a selector list and `text-decoration-thickness`: Chrome and Edge 89+, Firefox 84+, Safari 14+. `font-synthesis-weight` and `font-synthesis-style` need Chrome 97, Firefox 111 or Safari 16.4; older browsers ignore them and may fake bold or italic. Versions are from MDN's browser compatibility data.
