# Ethiopic typography on the web

A practical guide to setting Ethiopic text, and Ethiopic mixed with English, in websites and web applications. The API is documented in the [`@ethiopic/typography` README](../packages/typography/README.md). The [typography playground](../apps/playground) shows every setting on real text: the Universal Declaration of Human Rights in Amharic and English.

The guidance draws on the W3C [Ethiopic Layout Requirements](https://www.w3.org/TR/elreq/) (ELReq, Working Draft of 26 May 2020), [CSS Text Level 3](https://www.w3.org/TR/css-text-3/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/), and on measurements of the fonts in [`@ethiopic/fonts`](../packages/fonts/README.md). Browser behaviour described here was tested in Chrome, Firefox and WebKit (Safari's engine), in Playwright's builds for Linux.

## Why Ethiopic text needs its own settings

**Ethiopic letters are tall.** In the catalog's web fonts, the typical Ethiopic syllable reaches 0.65–0.86 em above the baseline: about the height of a Latin capital (0.67–0.76 em), well above Latin lowercase (0.49–0.58 em). A line of Ethiopic is as dense as a line of Latin capitals, so it needs more space between lines. The presets give Ethiopic text 0.2–0.3 more line height than Latin text: 1.8 against 1.5 by default.

ELReq doesn't give line-height values. The defaults are the SRS's example values, checked against these measurements. The 1.5 for Latin is also the WCAG 2.2 SC 1.4.8 minimum for body text. The playground's "Letter heights" panel measures the selected fonts in your browser.

**Mixing fonts needs care.** ELReq §2.1.1 describes how hard it is to match the heights of Ethiopic and Latin letters from different fonts. It proposes "Zen" alignment: the Latin Z should be as tall as the Ethiopic ን. ELReq §2.1.2 notes that publishers often set the Latin typeface heavier to match its Ethiopic counterpart. Both problems go away when the Latin letters come from the Ethiopic font itself. Every font in the catalog covers Latin, and the presets use one family for both scripts. If you choose a separate Latin font, compare Z and ን in the playground, and consider a heavier `latin.weight`.

## Mixed Amharic and English

**Mark every language change with `lang`.** The stylesheet picks settings from `lang` attributes, the same markup that screen readers use to switch pronunciation (WCAG 2.2 SC 3.1.1 and 3.1.2):

```html
<html lang="am">
  <h2>አንቀጽ ፩ <span lang="en">(Article 1)</span></h2>
  <p>የሰው፡ልጅ፡ሁሉ፡ሲወለድ፡ነጻና፡በክብርና፡በመብትም፡እኩልነት፡ያለው፡ነው።</p>
  <p lang="en">All human beings are born free and equal in dignity and rights.</p>
</html>
```

Text without a `lang` of its own inherits from its parent. A page with no `lang` at all gets the Latin settings.

**Inline elements switch fonts, not line height.** `<span lang="en">` inside an Amharic paragraph gets the Latin font, spacing and emphasis. It keeps the paragraph's line height, so lines stay evenly spaced. It also keeps the paragraph's weight, so English words in a bold heading stay bold. A block element such as `<p lang="en">` gets all the Latin settings.

**Ethiopic is written left to right.** Don't set `dir="rtl"` for Ethiopic text. Mixed Ethiopic and English is one left-to-right flow, and the browser's bidirectional algorithm (UAX #9) needs no help with it. The stylesheet never sets `direction` or `unicode-bidi`. The playground's tests check that every element's direction is the same with and without it.

**Add the languages you use.** The Ethiopic settings apply to the languages in `@ethiopic/core` (Amharic, Tigrinya, Ge'ez, Tigre, Blin, and Oromo written in Ethiopic as `om-Ethi`), and to `und-Ethi`. For other Ethiopic-script languages, such as Sebat Bet Gurage, pass `languages`. CSS can't select every tag with an `Ethi` script subtag: Chrome doesn't support wildcards such as `:lang("*-Ethi")`, so each language is listed. Text tagged with a Latin script subtag, such as `am-Latn`, gets the Latin settings.

## Presets

Each preset is a starting point. Any option overrides it.

| Preset                     | For                                                                 | What's different from `general-web`                                                                     |
| -------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `general-web`              | Websites and applications with ordinary body text                   | The defaults: Noto Sans Ethiopic, 1rem on a 1.2 scale, line heights 1.8 and 1.5                         |
| `government-documents`     | Public-sector pages and forms read by everyone                      | 1.125rem, line heights 1.9 and 1.6, centered titles, bold Ethiopic emphasis, 70ch measure               |
| `administrative-dashboard` | Dense screens: tables, forms, filters                               | 0.875rem on a flat 1.125 scale, line height 1.7 for Ethiopic, semi-bold (600), tabular digits in tables |
| `educational`              | Learning materials, including for children and new readers of fidel | 1.25rem, line heights 1.9 and 1.6, bold Ethiopic emphasis, a short 60ch measure                         |
| `editorial`                | News, articles, essays, books                                       | Noto Serif Ethiopic at 1.125rem, line heights 1.85 and 1.6, centered titles, bold Ethiopic emphasis     |
| `formal-reports`           | Reports, policies, minutes, on screen or printed                    | Noto Serif Ethiopic, centered titles, bold Ethiopic emphasis, tabular digits in tables, 80ch measure    |

All six keep body line heights at 1.5 or more, never justify text, and keep the measure within 80 characters, as WCAG 2.2 SC 1.4.8 recommends. Sizes are in rem, so the reader's browser font size setting still applies (SC 1.4.4). Every preset's `rationale` gives the reasons for its values.

Check the dashboard preset's 0.875rem with your font: small Ethiopic text loses detail sooner than Latin text at the same size.

## Emphasis

Most Ethiopic fonts have no italic. In the catalog only Google Sans has one, with true Ethiopic italics slanted 10°; Noto Sans and Noto Serif Ethiopic, which the presets use, have none. When a page asks for an italic the font lacks, browsers slant the upright letters instead. ELReq §2.7.1 records that italics were tried after desktop publishing arrived, and that underlining became the established emphasis by the mid-20th century. It leaves open how far a faked italic should slant.

`emphasis` sets how `<em>` looks, per script:

- `italic`: the browser default. Fine for Latin text. Ethiopic text gets a faked slant.
- `bold`: the presets' choice for Ethiopic, except `general-web` and `administrative-dashboard`. It's clear in every font with a bold weight.
- `underline`: the traditional Ethiopic emphasis. On the web it can be mistaken for a link, so use it only where links look different. ELReq notes that underlines in Ethiopic print were often heavier; `underline.thickness` sets that.

`synthesis: { style: false }` stops the browser from faking italics for that script. Then `<i>`, `<cite>` and other italic elements stay upright in Ethiopic text. Turn it off only if your design marks those elements another way.

## Headings

ELReq §4.4 finds the default heading sizes and weights of browsers acceptable for Ethiopic. It doesn't recommend underlining or colouring headings, and it records document and chapter titles as usually centered. `headings.titleAlign: "center"` centers h1 and h2. The government, editorial and report presets do so.

Headings use a modular size scale (`--font-size-h1` to `--font-size-h6`), and each script gets its own heading weight and line height. Ethiopic headings get 1.4 and Latin headings 1.2, so two-line Ethiopic headings don't crowd.

## Line breaking and word spacing

Modern Ethiopic text separates words with spaces. Older and classical text uses the Ethiopic wordspace ፡ (U+1361), often with no space after it. Unicode lets a line break after the wordspace ([UAX #14](https://www.unicode.org/reports/tr14/) class BA), and browsers break there as they do after spaces.

CSS Text 3 §5.1 describes two line-breaking styles for Ethiopic: breaking only between words, and also between letters inside a word. ELReq §3.2 records splitting words anywhere, without a hyphen, as classical practice. `wordBreak: "break-all"` gives the second style for Ethiopic text, for narrow columns or a classical look. Latin text keeps breaking between words.

`wordSpacing` widens spaces. CSS Text 3 §7.1 counts U+1361 as a word separator too, but Chrome, Firefox and WebKit don't widen it, so `wordSpacing` has no effect on text that uses ፡ alone. Use `letterSpacing` there, or add spaces after the wordspace.

**Don't justify.** Justified Ethiopic text has a long history in print. ELReq §3.3 describes how wordspace text was justified, and §3.3.6 notes that typesetting software treats ፡ as punctuation rather than as stretchable space. Chrome, Firefox and WebKit do the same: justified text stretches only at real spaces, so lines that separate words with ፡ alone end ragged. The playground's tests check this. Justified text also leaves uneven gaps that make reading harder, and WCAG 2.2 SC 1.4.8 asks for a way to read text unjustified. `textAlign: "justify"` is accepted, with a warning.

## Line length

`measure` sets the `--measure` variable, in `ch`, but doesn't apply it, because only you know which elements hold running text:

```css
.prose :is(p, li, blockquote) {
  max-inline-size: var(--measure);
}
```

`ch` is the width of the digit 0 in the current font. In Noto Sans Ethiopic an Ethiopic syllable averages 1.16ch, so a 70ch line holds about 60 syllables. Measured on UDHR Article 1 in the same font, an Amharic word with its space takes 5.2ch and an English word 4.7ch. A line holds a few fewer Amharic words, but the Amharic article as a whole is about a quarter shorter than the English.

## Using the stylesheet in an application

- **Build time:** write `typography.toStylesheet()` to a `.css` file. This is the simplest and works everywhere.
- **Run time:** pass it to a constructed `CSSStyleSheet` and add that to `document.adoptedStyleSheets`. This works under a strict Content Security Policy (`style-src 'self'`) with no inline styles. The playground does this.
- **Your rules win.** Every generated selector has zero specificity. In cascade layers, unlayered rules beat layered ones: if your base styles are in a layer, put the typography in an earlier one (`layer: "typography"`, then `@layer typography, base;`).
- **One part of a page:** `scope: "#article"` confines everything to one element and its descendants.
- **Only the variables:** `toCss()` emits the custom properties alone, for design systems that apply them in their own components.
