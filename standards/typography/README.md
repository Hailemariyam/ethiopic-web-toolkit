# Typography

What `@ethiopic/typography` takes from each specification, and where the code and tests are. The practical guidance is in the [typography guide](../../docs/typography.md).

The main source is the W3C [Ethiopic Layout Requirements](https://www.w3.org/TR/elreq/) (ELReq), a Working Draft of 26 May 2020. Its URL in the SRS, `/TR/ethiopic-layout/`, doesn't exist. Many of ELReq's points are open questions, so the toolkit gives them as defaults you can change, not as rules.

## ELReq

| Section                               | What it says                                                                                              | What the toolkit does                                                                                              | Checked by                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| §2.1.1 Relative character heights     | Matching Ethiopic and Latin heights is hard; proposes "Zen" alignment, Latin Z as tall as Ethiopic ን      | Presets set Latin text in the Ethiopic font's own Latin letters. The playground measures Z and ን for any font pair | `presets.test.ts`; e2e "measures letter heights"                                                    |
| §2.1.2 Relative typeface weights      | Latin type is often set heavier to match Ethiopic                                                         | Weights are set per script                                                                                         | `create.test.ts`                                                                                    |
| §2.7.1 Emphasis within prose          | Underlining became established by mid-century; italics were experimental; faked slant is an open question | `emphasis` per script: `italic`, `bold` or `underline`; `synthesis.style` stops faked italics; presets use bold    | `css.test.ts`; e2e "styles emphasis by the script of the text"                                      |
| §3.2 Line breaking and word splitting | Classical text splits words anywhere, without hyphens                                                     | `wordBreak: "break-all"` for Ethiopic text only                                                                    | e2e "breaks Ethiopic lines after the wordspace, or anywhere with break-all"                         |
| §3.3 Justification with wordspace     | Justification is traditional; §3.3.6: software treats ፡ as punctuation, not stretchable space             | Presets never justify; `textAlign: "justify"` gives a warning                                                      | `create.test.ts`; e2e "justifies text at spaces, which browsers don't do at the Ethiopic wordspace" |
| §4.4 Section headings                 | Default sizes and weights are acceptable; no underline or colour; titles usually centered                 | Heading rules set no decoration or colour; `headings.titleAlign: "center"` centers h1 and h2                       | `css.test.ts`                                                                                       |

ELReq gives no line-height values. The toolkit's 1.8 for Ethiopic and 1.5 for Latin are the SRS's example values, checked against the measured letter heights of the catalog's fonts (see the [guide](../../docs/typography.md#why-ethiopic-text-needs-its-own-settings)).

## Other specifications

| Specification                                                                              | Used for                                                                                                  | Checked by                                                                               |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [UAX #9](https://www.unicode.org/reports/tr9/) bidirectional algorithm                     | Mixed text stays one LTR flow: nothing sets `direction` or `unicode-bidi`                                 | `css.test.ts`; e2e "never changes the text direction"                                    |
| [UAX #14](https://www.unicode.org/reports/tr14/) line breaking                             | U+1361 is class BA: lines may break after the wordspace                                                   | e2e "breaks Ethiopic lines after the wordspace"                                          |
| [CSS Text 3](https://www.w3.org/TR/css-text-3/) §5.1                                       | Ethiopic's two line-breaking styles: `word-break: normal` and `break-all`                                 | e2e, as above                                                                            |
| CSS Text 3 §7.1                                                                            | U+1361 is a word-separator character. Browsers don't widen it with `word-spacing`                         | e2e "applies word spacing to spaces, which browsers don't do for the Ethiopic wordspace" |
| [CSS Text Decoration 4](https://www.w3.org/TR/css-text-decor-4/)                           | `text-decoration-thickness`, `text-underline-offset` per script                                           | `css.test.ts`                                                                            |
| [CSS Fonts 4](https://www.w3.org/TR/css-fonts-4/) `font-synthesis-weight`, `-style`        | Whether the browser may fake bold or italic, per script                                                   | `css.test.ts`; e2e "generates CSS the browser accepts in full"                           |
| [Selectors 4](https://www.w3.org/TR/selectors-4/) `:where()`, `:is()`, `:not()`, `:lang()` | Zero-specificity rules chosen by language. Chrome doesn't support `:lang()` wildcards, so tags are listed | `css.test.ts`; e2e "gives each script its own settings, chosen by language"              |
| [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/) `@layer`                             | The `layer` option                                                                                        | `css.test.ts`                                                                            |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) SC 1.4.4                                         | Sizes in rem, so browser text size settings apply                                                         | `tokens.test.ts`                                                                         |
| WCAG 2.2 SC 1.4.8 (AAA)                                                                    | Presets: body line height at least 1.5, no justification, measure within 80 characters                    | `presets.test.ts`                                                                        |
| WCAG 2.2 SC 3.1.1, 3.1.2                                                                   | Settings follow the `lang` markup that assistive technology already needs                                 | e2e "gives each script its own settings, chosen by language"                             |

Unit tests are in `packages/typography/src`; e2e tests are in `apps/playground/e2e/typography.spec.ts` and run in Chrome, Firefox and WebKit. The font report test runs in Chrome only, because it reads the Chrome DevTools Protocol.

## Open questions

These are open in ELReq too. Changes should cite new sources.

- **Heading 1 and 2 alignment.** ELReq asks whether they should be centered by default. `general-web` keeps them at the start, as browsers do. The document presets center them.
- **The slant of a faked italic.** ELReq suggests 10%. The toolkit doesn't set an angle: `italic` is left to the browser, and the presets avoid faked italics.
- **How much heavier Latin text should be.** The presets avoid the question by using one font for both scripts.
- **Justifying wordspace text.** ELReq §3.3.6 expects that reclassifying U+1361 as a space separator (Zs) would help. Until browsers stretch it, justified wordspace text ends ragged.
