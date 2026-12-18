import { ETHIOPIC_SYSTEM_FALLBACKS } from "@ethiopic/fonts";

import type { PresetOptions, TypographyPreset } from "../types.js";

// Presets are starting points to adjust, not rules (SRS §9). Shared reasons, cited once:
//
// - Line height: in the seven catalog fonts the median Ethiopic syllable reaches about the Latin
//   capital height (0.65–0.86 em) and none descend below the baseline, while Latin lowercase
//   reaches 0.49–0.58 em (measured from the release files with fontTools, 2026-12-17). Every
//   Ethiopic letter fills the band a Latin capital does, so a line of Ethiopic is denser than a
//   line of English at the same size; each preset gives Ethiopic about 0.3 more line height.
// - Body line heights are at least 1.5, the minimum of WCAG 2.2 SC 1.4.8 (AAA), and no preset
//   justifies text, which the same criterion also rules out.
// - Sizes are in rem so that the reader's browser font size setting still applies (WCAG 2.2
//   SC 1.4.4 asks for text that can be resized to 200%).
// - The Latin family is the Ethiopic family itself: every catalog font has Latin letters
//   designed with its Ethiopic ones, which sidesteps the height and weight mismatches between
//   typeface pairs that ELReq §2.1.1–2.1.2 describe. Set `latin.family` to pair another font.

const NOTO_SANS = "Noto Sans Ethiopic";
const NOTO_SERIF = "Noto Serif Ethiopic";

/** Every value of a preset, filled in from here unless the preset sets it. */
export const DEFAULT_PRESET_OPTIONS: PresetOptions = Object.freeze({
  ethiopic: {
    family: NOTO_SANS,
    fallbacks: ETHIOPIC_SYSTEM_FALLBACKS,
    generic: "sans-serif",
    weight: 400,
    boldWeight: 700,
    lineHeight: 1.8,
    letterSpacing: "normal",
    wordSpacing: "normal",
    wordBreak: "normal",
    emphasis: "italic",
    synthesis: { weight: true, style: true },
    underline: { thickness: "auto", offset: "auto" },
    headings: { weight: 700, lineHeight: 1.4 },
  },
  latin: {
    family: NOTO_SANS,
    fallbacks: [],
    generic: "sans-serif",
    weight: 400,
    boldWeight: 700,
    lineHeight: 1.5,
    letterSpacing: "normal",
    wordSpacing: "normal",
    wordBreak: "normal",
    emphasis: "italic",
    synthesis: { weight: true, style: true },
    underline: { thickness: "auto", offset: "auto" },
    headings: { weight: 700, lineHeight: 1.2 },
  },
  fontSize: { base: 1, ratio: 1.2 },
  headings: { titleAlign: "start" },
  textAlign: "start",
  tabularNumbers: "none",
  kerning: "auto",
} satisfies PresetOptions);

const SHARED_RATIONALE = [
  "Ethiopic gets about 0.3 more line height than Latin: Ethiopic letters reach the height of Latin capitals and fill every line more densely than lowercase Latin text does (measured in the catalog fonts).",
  "Body line heights are at least 1.5 and text isn't justified, as WCAG 2.2 SC 1.4.8 recommends.",
  "Sizes are in rem, so readers' browser font size settings still apply.",
  "Latin text uses the Latin letters of the Ethiopic font, designed to sit with its Ethiopic ones (ELReq §2.1.1–2.1.2 describe the height and weight mismatches between separate fonts).",
];

// Keeping Ethiopic text upright: few Ethiopic fonts have italics (in the catalog, only Google
// Sans), and browsers fake one by slanting; ELReq §2.7.1 leaves the right amount of slant an open question.
const UPRIGHT_EMPHASIS =
  "Ethiopic emphasis (<em>) is bold and the browser doesn't fake Ethiopic italics: Noto Sans and Noto Serif Ethiopic have no italic, and ELReq §2.7.1 leaves the slant of a faked one an open question.";
const CENTERED_TITLES =
  "h1 and h2 are centered: ELReq §4.4 records document and chapter titles as centered in Ethiopic books and magazines.";

function preset(definition: TypographyPreset): TypographyPreset {
  return Object.freeze(definition);
}

/** The six presets of SRS §9.2. */
export const TYPOGRAPHY_PRESETS: readonly TypographyPreset[] = Object.freeze([
  preset({
    id: "general-web",
    name: "General web applications",
    description: "Websites and web applications with ordinary body text. The default preset.",
    options: {},
    rationale: [
      "Line heights 1.8 (Ethiopic) and 1.5 (Latin) are the SRS example values; 1.5 is the WCAG minimum for body text.",
      "Body text is the reader's default size (1rem) on a 1.2 scale.",
      ...SHARED_RATIONALE,
    ],
  }),
  preset({
    id: "government-documents",
    name: "Government documents",
    description:
      "Public-sector pages, forms and documents read by everyone, including people who rarely read on screens.",
    options: {
      ethiopic: {
        lineHeight: 1.9,
        emphasis: "bold",
        synthesis: { style: false },
        headings: { lineHeight: 1.45 },
      },
      latin: { lineHeight: 1.6, headings: { lineHeight: 1.25 } },
      fontSize: { base: 1.125, ratio: 1.25 },
      headings: { titleAlign: "center" },
      measure: 70,
    },
    rationale: [
      "Body text is 1.125rem (18px at the default browser setting) with generous line height, for readers of every age and reading habit.",
      CENTERED_TITLES,
      UPRIGHT_EMPHASIS,
      "--measure is 70ch, within the 80 characters of WCAG 2.2 SC 1.4.8.",
      ...SHARED_RATIONALE,
    ],
  }),
  preset({
    id: "administrative-dashboard",
    name: "Administrative dashboards",
    description: "Dense admin screens: tables, forms, filters and small panels.",
    options: {
      ethiopic: { lineHeight: 1.7, boldWeight: 600, headings: { weight: 600, lineHeight: 1.35 } },
      latin: { boldWeight: 600, headings: { weight: 600 } },
      fontSize: { base: 0.875, ratio: 1.125 },
      tabularNumbers: "tables",
    },
    rationale: [
      "Body text is 0.875rem (14px at the default browser setting) on a flat 1.125 scale, to fit dense screens; check Ethiopic at that size with your font in the playground.",
      "Bold and headings are semi-bold (600), which stands out without crowding small text.",
      "Table digits are tabular (fixed width), so numbers line up in columns.",
      ...SHARED_RATIONALE,
    ],
  }),
  preset({
    id: "educational",
    name: "Educational platforms",
    description: "Learning sites and materials, including for children and new readers of fidel.",
    options: {
      ethiopic: {
        lineHeight: 1.9,
        emphasis: "bold",
        synthesis: { style: false },
        headings: { lineHeight: 1.45 },
      },
      latin: { lineHeight: 1.6, headings: { lineHeight: 1.25 } },
      fontSize: { base: 1.25, ratio: 1.2 },
      measure: 60,
    },
    rationale: [
      "Body text is 1.25rem (20px at the default browser setting), the largest of the presets, for young and new readers.",
      UPRIGHT_EMPHASIS,
      "--measure is 60ch, a short line that is easy to follow back to its start.",
      ...SHARED_RATIONALE,
    ],
  }),
  preset({
    id: "editorial",
    name: "Editorial content",
    description: "Long-form reading: news, articles, essays and books.",
    options: {
      ethiopic: {
        family: NOTO_SERIF,
        generic: "serif",
        lineHeight: 1.85,
        emphasis: "bold",
      },
      latin: { family: NOTO_SERIF, generic: "serif", lineHeight: 1.6 },
      fontSize: { base: 1.125, ratio: 1.25 },
      headings: { titleAlign: "center" },
      measure: 70,
    },
    rationale: [
      "A serif face (Noto Serif Ethiopic) for long reading, at 1.125rem.",
      CENTERED_TITLES,
      "Ethiopic emphasis (<em>) is bold, because Noto Serif Ethiopic has no italic.",
      "--measure is 70ch, within the 80 characters of WCAG 2.2 SC 1.4.8.",
      ...SHARED_RATIONALE,
    ],
  }),
  preset({
    id: "formal-reports",
    name: "Formal reports",
    description: "Reports, policies, minutes and other formal documents, on screen or printed.",
    options: {
      ethiopic: {
        family: NOTO_SERIF,
        generic: "serif",
        emphasis: "bold",
        synthesis: { style: false },
      },
      latin: { family: NOTO_SERIF, generic: "serif" },
      headings: { titleAlign: "center" },
      tabularNumbers: "tables",
      measure: 80,
    },
    rationale: [
      "A serif face (Noto Serif Ethiopic) at the reader's default size, on a 1.2 scale.",
      CENTERED_TITLES,
      UPRIGHT_EMPHASIS,
      "Table digits are tabular, so figures line up in columns.",
      "--measure is 80ch, the most WCAG 2.2 SC 1.4.8 allows.",
      ...SHARED_RATIONALE,
    ],
  }),
]);
