import "../styles.css";

import { WEB_FONT_FAMILIES } from "@ethiopic/fonts";
import { createFontLoader } from "@ethiopic/fonts/dom";
import type { EmphasisStyle, Script, Typography, WordBreak } from "@ethiopic/typography";
import { createTypography, getPresetRegistry, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";

import { externalLink, h, replace, uniqueId } from "../dom.js";
import { fontFaceRules } from "../fonts.js";
import { siteFooter, siteHeader } from "../layout.js";
import { codeBlock } from "../panels.js";
import {
  AMHARIC,
  AMHARIC_SOURCE,
  countWords,
  ENGLISH,
  ENGLISH_SOURCE,
  heading,
  NUMERALS,
  spaced,
} from "./sample.js";
import type { ScriptSettings, Settings } from "./settings.js";
import { createSnippet, fontById, presetSettings, RATIOS, SCRIPTS, toOptions } from "./settings.js";

// ---------------------------------------------------------------------------------------------
// State

const params = new URLSearchParams(location.search);
/** Matches the CSS breakpoint where the sidebar moves above the page. */
const NARROW = matchMedia("(max-width: 900px)");
const initialPreset = getPresetRegistry().has(params.get("preset") ?? "")
  ? (params.get("preset") as string)
  : "general-web";

let settings: Settings = presetSettings(initialPreset);
let typography: Typography = createTypography(toOptions(settings));

const SCRIPT_LABELS: Record<Script, string> = { ethiopic: "Ethiopic", latin: "Latin" };
const EMPHASIS_LABELS: Record<EmphasisStyle, string> = {
  italic: "Italic",
  bold: "Bold",
  underline: "Underline",
};
const WORD_BREAK_LABELS: Record<WordBreak, string> = {
  normal: "Between words",
  "break-all": "Anywhere (break-all)",
};

// ---------------------------------------------------------------------------------------------
// Fonts

const loader = createFontLoader();
let loadToken = 0;

async function loadFonts(): Promise<void> {
  const token = ++loadToken;
  const fonts = [...new Set(SCRIPTS.map((script) => settings[script].fontId))].map(fontById);
  setStatus(`Loading ${fonts.map((font) => font.family).join(" and ")}…`, "busy");
  try {
    await Promise.all(fonts.map((font) => loader.loadAll(fontFaceRules(font))));
    if (token !== loadToken) return;
    setStatus(`${fonts.map((font) => font.family).join(" and ")} loaded.`, "ok");
    renderHeights();
  } catch {
    if (token !== loadToken) return;
    setStatus("Couldn't load the fonts. The preview shows fallback fonts.", "error");
  }
}

// ---------------------------------------------------------------------------------------------
// Layout helpers

const statusLine = h("p", {
  class: "status",
  attrs: { id: "load-status", role: "status", "aria-live": "polite" },
});
function setStatus(text: string, kind: "busy" | "ok" | "warning" | "error"): void {
  statusLine.textContent = text;
  statusLine.dataset.kind = kind;
}

function field(label: string, control: HTMLElement, extra?: Node): HTMLElement {
  control.id ||= uniqueId("control");
  return h("div", { class: "field" }, [
    h("label", { text: label, attrs: { for: control.id } }),
    control,
    extra ?? null,
  ]);
}

function select<Value extends string>(
  options: readonly { value: Value; label: string }[],
  value: Value,
  onChange: (value: Value) => void,
): HTMLSelectElement {
  const element = h(
    "select",
    { on: { change: () => onChange(element.value as Value) } },
    options.map((option) => h("option", { text: option.label, attrs: { value: option.value } })),
  );
  element.value = value;
  return element;
}

interface SliderOptions {
  min: number;
  max: number;
  step: number;
  value: number;
  format: (value: number) => string;
  onInput: (value: number) => void;
}

function slider(label: string, options: SliderOptions): HTMLElement {
  const output = h("output", { text: options.format(options.value) });
  const input = h("input", {
    attrs: { type: "range", min: options.min, max: options.max, step: options.step },
    on: {
      input: () => {
        const value = Number(input.value);
        output.textContent = options.format(value);
        options.onInput(value);
      },
    },
  });
  input.value = String(options.value);
  input.id = uniqueId("slider");
  output.htmlFor.add(input.id);
  return field(label, input, output);
}

const em = (value: number) => (value === 0 ? "normal" : `${Number(value.toFixed(3))}em`);

// ---------------------------------------------------------------------------------------------
// Controls

const controlsArea = h("div", { class: "typography-controls" });

function weightRange(fontId: string): { min: number; max: number; step: number } {
  const font = fontById(fontId);
  const axis = font.axes.find((entry) => entry.tag === "wght");
  if (axis) return { min: axis.min, max: axis.max, step: 1 };
  return { min: Math.min(...font.weights), max: Math.max(...font.weights), step: 100 };
}

function scriptControls(script: Script): HTMLElement {
  const values = settings[script];
  const set = (change: Partial<ScriptSettings>) => {
    Object.assign(settings[script], change);
    update();
  };
  const weights = weightRange(values.fontId);
  const weight = slider("Weight", {
    ...weights,
    value: values.weight,
    format: String,
    onInput: (value) => set({ weight: value }),
  });
  const single = weights.min === weights.max;
  weight.querySelector("input")?.toggleAttribute("disabled", single);
  if (single) weight.append(h("span", { class: "note", text: "This font has one weight." }));

  return h("fieldset", { class: "control-group" }, [
    h("legend", { text: `${SCRIPT_LABELS[script]} text` }),
    field(
      "Font",
      select(
        WEB_FONT_FAMILIES.map((font) => ({ value: font.id, label: font.family })),
        values.fontId,
        (fontId) => {
          const range = weightRange(fontId);
          set({ fontId, weight: Math.min(range.max, Math.max(range.min, values.weight)) });
          renderControls();
          void loadFonts();
        },
      ),
    ),
    weight,
    slider("Line height", {
      min: 1,
      max: 2.6,
      step: 0.05,
      value: values.lineHeight,
      format: (value) => value.toFixed(2),
      onInput: (value) => set({ lineHeight: value }),
    }),
    slider("Heading line height", {
      min: 1,
      max: 2,
      step: 0.05,
      value: values.headingLineHeight,
      format: (value) => value.toFixed(2),
      onInput: (value) => set({ headingLineHeight: value }),
    }),
    slider("Letter spacing", {
      min: -0.05,
      max: 0.2,
      step: 0.005,
      value: values.letterSpacing,
      format: em,
      onInput: (value) => set({ letterSpacing: value }),
    }),
    slider("Word spacing", {
      min: 0,
      max: 0.5,
      step: 0.01,
      value: values.wordSpacing,
      format: em,
      onInput: (value) => set({ wordSpacing: value }),
    }),
    field(
      "Emphasis (<em>)",
      select(
        (Object.keys(EMPHASIS_LABELS) as EmphasisStyle[]).map((value) => ({
          value,
          label: EMPHASIS_LABELS[value],
        })),
        values.emphasis,
        (emphasis) => set({ emphasis }),
      ),
    ),
    script === "ethiopic"
      ? field(
          "Line breaks",
          select(
            (Object.keys(WORD_BREAK_LABELS) as WordBreak[]).map((value) => ({
              value,
              label: WORD_BREAK_LABELS[value],
            })),
            values.wordBreak,
            (wordBreak) => set({ wordBreak }),
          ),
        )
      : null,
  ]);
}

function renderControls(): void {
  const preset = getPresetRegistry().getOrThrow(settings.preset);
  renderPreset();
  replace(controlsArea, [
    h("fieldset", { class: "control-group" }, [
      h("legend", { text: "Preset" }),
      field(
        "Start from",
        select(
          TYPOGRAPHY_PRESETS.map((entry) => ({ value: entry.id, label: entry.name })),
          settings.preset,
          (id) => {
            settings = presetSettings(id);
            const url = new URL(location.href);
            url.searchParams.set("preset", id);
            history.replaceState(null, "", url);
            renderControls();
            update();
            void loadFonts();
          },
        ),
      ),
      h("p", { class: "note", text: preset.description }),
      h("button", {
        class: "button-quiet",
        text: "Reset to the preset",
        attrs: { type: "button" },
        on: {
          click: () => {
            settings = presetSettings(settings.preset);
            renderControls();
            update();
            void loadFonts();
          },
        },
      }),
    ]),
    h("fieldset", { class: "control-group" }, [
      h("legend", { text: "Sizes" }),
      slider("Body size", {
        min: 0.75,
        max: 1.5,
        step: 0.0625,
        value: settings.base,
        format: (value) => `${value}rem (${value * 16}px by default)`,
        onInput: (value) => {
          settings.base = value;
          update();
        },
      }),
      field(
        "Scale ratio",
        select(
          RATIOS.map((ratio) => ({ value: String(ratio.value), label: ratio.label })),
          String(RATIOS.find((ratio) => ratio.value === settings.ratio)?.value ?? 1.2),
          (value) => {
            settings.ratio = Number(value);
            update();
          },
        ),
      ),
    ]),
    scriptControls("ethiopic"),
    scriptControls("latin"),
    h("fieldset", { class: "control-group" }, [
      h("legend", { text: "Alignment" }),
      field(
        "Titles (h1, h2)",
        select(
          [
            { value: "start", label: "Start" },
            { value: "center", label: "Centered" },
          ],
          settings.titleAlign,
          (value) => {
            settings.titleAlign = value;
            update();
          },
        ),
      ),
      field(
        "Paragraphs",
        select(
          [
            { value: "start", label: "Start" },
            { value: "justify", label: "Justified" },
          ],
          settings.textAlign,
          (value) => {
            settings.textAlign = value;
            update();
          },
        ),
      ),
    ]),
  ]);
}

// ---------------------------------------------------------------------------------------------
// Preview

const PREVIEW_ID = "typography-preview";
const previewSheet = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, previewSheet];

const preview = h("article", {
  class: "typography-preview",
  // The page around the preview is English; the article is in Amharic, with English parts.
  attrs: { id: PREVIEW_ID, lang: "am", "aria-labelledby": "preview-title" },
});

function buildPreview(): void {
  const wordRow = (label: string, number: string, amharic: string, english: string) =>
    h("tr", {}, [
      h("th", { text: label, attrs: { scope: "row" } }),
      h("td", { text: number, attrs: { lang: "am" } }),
      h("td", { text: String(countWords(amharic)) }),
      h("td", { text: String(countWords(english)) }),
    ]);
  replace(preview, [
    h("h1", { text: spaced(AMHARIC.title), attrs: { id: "preview-title", lang: "am" } }),
    h("p", { class: "byline", text: spaced(AMHARIC.credit), attrs: { lang: "am" } }),
    h("h2", { attrs: { lang: "am" } }, [
      heading(AMHARIC.article1Heading),
      " ",
      h("span", { text: "(Article 1)", attrs: { lang: "en" } }),
    ]),
    h("p", {
      text: spaced(AMHARIC.article1),
      attrs: { lang: "am", "data-sample": "article-1-am" },
    }),
    h("p", { text: ENGLISH.article1, attrs: { lang: "en", "data-sample": "article-1-en" } }),
    h("h2", { attrs: { lang: "am" } }, [
      heading(AMHARIC.article3Heading),
      " ",
      h("span", { text: "(Article 3)", attrs: { lang: "en" } }),
    ]),
    h("p", { text: spaced(AMHARIC.article3), attrs: { lang: "am" } }),
    h("p", { text: ENGLISH.article3, attrs: { lang: "en" } }),
    h("p", { text: NUMERALS, attrs: { lang: "am", "data-sample": "numerals" } }),
    h("section", { attrs: { lang: "en", "aria-labelledby": "preview-about" } }, [
      h("h2", { text: "About this text", attrs: { id: "preview-about" } }),
      h("p", { attrs: { "data-sample": "about" } }, [
        "The ",
        h("abbr", { text: "UDHR", attrs: { title: "Universal Declaration of Human Rights" } }),
        " was adopted by the United Nations General Assembly in Paris on 10 December 1948. The Amharic text is the translation credited ",
        h("q", { text: spaced(AMHARIC.credit), attrs: { lang: "am" } }),
        " (prepared by ",
        h("abbr", { text: "UNESCO" }),
        ", translated by the Ethiopian National Commission), from the ",
        externalLink(AMHARIC_SOURCE.url, "UDHR in XML"),
        " project.",
      ]),
      h("ul", {}, [
        h("li", {}, [
          h("em", { text: "ነጻና", attrs: { lang: "am" } }),
          " · ",
          h("em", { text: "free" }),
          ": emphasis",
        ]),
        h("li", {}, [
          h("strong", { text: "እኩልነት", attrs: { lang: "am" } }),
          " · ",
          h("strong", { text: "equal" }),
          ": strong",
        ]),
        h("li", {}, [
          h("a", { text: "ሕሊና", attrs: { lang: "am", href: ENGLISH_SOURCE.url } }),
          " · ",
          h("a", { text: "conscience", attrs: { href: ENGLISH_SOURCE.url } }),
          ": links",
        ]),
      ]),
      // Narrow screens scroll the table rather than the page.
      h(
        "div",
        {
          class: "table-scroll",
          attrs: { tabindex: 0, role: "region", "aria-label": "Words in each article (table)" },
        },
        [
          h("table", {}, [
            h("caption", { text: "Words in each article" }),
            h("thead", {}, [
              h("tr", {}, [
                h("th", { text: "Article", attrs: { scope: "col" } }),
                h("th", { text: "Number", attrs: { scope: "col" } }),
                h("th", { text: "Amharic", attrs: { scope: "col" } }),
                h("th", { text: "English", attrs: { scope: "col" } }),
              ]),
            ]),
            h("tbody", {}, [
              wordRow("Article 1", "፩", AMHARIC.article1, ENGLISH.article1),
              wordRow("Article 3", "፫", AMHARIC.article3, ENGLISH.article3),
            ]),
          ]),
        ],
      ),
      h("h2", { text: "With Ethiopic wordspace" }),
      h("p", {
        text: "Classical Ethiopic separates words with ፡ instead of spaces. Lines break after it, or anywhere when Ethiopic line breaks are set to break-all:",
      }),
    ]),
    h("p", {
      class: "wordspace",
      text: AMHARIC.article1,
      attrs: { lang: "am", "data-sample": "wordspace" },
    }),
  ]);
}

function applyTypography(): void {
  previewSheet.replaceSync(typography.toStylesheet({ scope: `#${PREVIEW_ID}` }));
}

// ---------------------------------------------------------------------------------------------
// Heights (ELReq §2.1.1)

const heightsArea = h("div", { class: "heights" });

/** How far a character's ink rises above the baseline, in em, measured on a canvas. */
function inkHeight(context: CanvasRenderingContext2D, script: Script, text: string): number {
  const style = typography.styleFor(script);
  context.font = `${style.fontWeight} 100px ${style.fontFamily}`;
  return context.measureText(text).actualBoundingBoxAscent / 100;
}

function renderHeights(): void {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return;
  const z = inkHeight(context, "latin", "Z");
  const x = inkHeight(context, "latin", "x");
  const n = inkHeight(context, "ethiopic", "ን");
  const latin = fontById(settings.latin.fontId).family;
  const ethiopic = fontById(settings.ethiopic.fontId).family;
  const sample = h("p", { class: "zen-sample", attrs: { "aria-hidden": "true" } }, [
    h("span", { text: "Zx", attrs: { lang: "en" } }),
    h("span", { text: "ን", attrs: { lang: "am" } }),
  ]);
  const [latinSpan, ethiopicSpan] = sample.children as unknown as [HTMLElement, HTMLElement];
  latinSpan.style.fontFamily = typography.fontStack("latin");
  ethiopicSpan.style.fontFamily = typography.fontStack("ethiopic");
  replace(heightsArea, [
    sample,
    h("dl", { class: "height-list" }, [
      h("dt", { text: `Latin Z (${latin})` }),
      h("dd", { text: `${z.toFixed(3)} em`, attrs: { "data-height": "Z" } }),
      h("dt", { text: `Latin x (${latin})` }),
      h("dd", { text: `${x.toFixed(3)} em` }),
      h("dt", { text: `Ethiopic ን (${ethiopic})` }),
      h("dd", { text: `${n.toFixed(3)} em`, attrs: { "data-height": "ን" } }),
      h("dt", { text: "ን as a share of Z" }),
      h("dd", { text: `${Math.round((n / z) * 100)}%`, attrs: { "data-height": "ratio" } }),
    ]),
    h("p", {
      class: "note",
      text: "Measured in this browser from the loaded fonts. ELReq §2.1.1 proposes matching ን to Z (“Zen” alignment) when pairing a Latin font with an Ethiopic one, and leaves it as an open question. Fonts in the catalog carry Latin letters designed with their Ethiopic ones, which is why the presets use one font for both.",
    }),
  ]);
}

// ---------------------------------------------------------------------------------------------
// Preset notes, warnings and CSS

const presetArea = h("div");
const warningsArea = h("div", { attrs: { "aria-live": "polite" } });
const cssArea = h("div", { class: "usage" });

function renderPreset(): void {
  const preset = getPresetRegistry().getOrThrow(settings.preset);
  replace(presetArea, [
    h("p", { text: preset.description }),
    h(
      "ul",
      { class: "rationale" },
      preset.rationale.map((reason) => h("li", { text: reason })),
    ),
    h("p", { class: "note" }, [
      "Presets are starting points, not rules. Sources: ",
      externalLink("https://www.w3.org/TR/elreq/", "W3C Ethiopic Layout Requirements (ELReq)"),
      " and ",
      externalLink("https://www.w3.org/TR/WCAG22/", "WCAG 2.2"),
      ".",
    ]),
  ]);
}

function renderCss(): void {
  replace(warningsArea, [
    typography.warnings.length > 0
      ? h(
          "ul",
          { class: "warnings" },
          typography.warnings.map((text) => h("li", { text })),
        )
      : null,
  ]);
  replace(cssArea, [
    codeBlock("JavaScript", createSnippet(settings), [
      "Only the settings that differ from the preset are listed.",
    ]),
    codeBlock("Stylesheet", typography.toStylesheet(), [
      "Tag your content with lang: elements in Ethiopic-script languages get the Ethiopic settings, all others the Latin ones. Every selector is wrapped in :where(), so your own rules win.",
      "Load the fonts with @font-face (see the Fonts page): the stylesheet only names them.",
    ]),
    codeBlock("Variables only", typography.toCss()),
  ]);
}

function update(): void {
  typography = createTypography(toOptions(settings));
  applyTypography();
  renderCss();
  renderHeights();
}

// ---------------------------------------------------------------------------------------------
// Page

function section(id: string, title: string, children: (Node | null)[]): HTMLElement {
  const headingId = `${id}-heading`;
  return h("section", { class: "panel", attrs: { id, "aria-labelledby": headingId } }, [
    h("h3", { text: title, attrs: { id: headingId } }),
    ...children,
  ]);
}

function mount(): void {
  const sidebar = h(
    "aside",
    { class: "sidebar", attrs: { "aria-labelledby": "settings-heading" } },
    [
      h("h2", { text: "Settings", attrs: { id: "settings-heading" } }),
      // Collapsed on narrow screens, so the preview isn't pushed far below the controls.
      h("details", { class: "settings-disclosure", attrs: { open: !NARROW.matches } }, [
        h("summary", { text: "Preset, fonts, sizes and spacing" }),
        controlsArea,
      ]),
    ],
  );
  const main = h("main", { attrs: { id: "main", "aria-labelledby": "page-title" } }, [
    h("div", { class: "font-header" }, [
      h("h2", {
        class: "font-title",
        text: "Mixed Ethiopic and Latin text",
        attrs: { id: "page-title" },
      }),
      h("p", {
        class: "font-summary",
        text: "Each script gets its own font, weight, line height and spacing, chosen by the lang of the text. Nothing sets the text direction: Ethiopic is written left to right.",
      }),
      statusLine,
      warningsArea,
    ]),
    section("preview", "Preview", [
      preview,
      h("p", { class: "source" }, [
        "Text: ",
        externalLink(AMHARIC_SOURCE.url, AMHARIC_SOURCE.title),
        "; ",
        externalLink(ENGLISH_SOURCE.url, ENGLISH_SOURCE.title),
        ".",
      ]),
    ]),
    section("heights", "Letter heights", [heightsArea]),
    section("preset", "About the preset", [presetArea]),
    section("css", "CSS and code", [cssArea]),
  ]);
  document.body.append(
    h("a", { class: "skip-link", text: "Skip to the preview", attrs: { href: "#preview" } }),
    siteHeader(
      "typography",
      "Ethiopic Typography Playground",
      "Typography from @ethiopic/typography: separate settings for Ethiopic and Latin text, presets, and CSS to copy.",
    ),
    h("div", { class: "layout" }, [sidebar, main]),
    siteFooter(
      "Fonts keep their own licences: see the Fonts page. The playground's code is MIT-licensed.",
    ),
  );
  buildPreview();
  renderControls();
  update();
  void loadFonts();
}

mount();
