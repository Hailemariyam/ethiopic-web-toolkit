import "./styles.css";

import type { EthiopicBlockId } from "@ethiopic/core";
import { BUILT_IN_LANGUAGES, ETHIOPIC_BLOCKS, isInRanges } from "@ethiopic/core";
import type { FontCategory, FontFamily, FontQuery, SampleText } from "@ethiopic/fonts";
import {
  findFonts,
  FONT_FAMILIES,
  getBlockCharacters,
  getSampleText,
  MEASURED_LANGUAGES,
  quoteFontFamily,
  SAMPLE_TEXTS,
} from "@ethiopic/fonts";
import { createFontLoader } from "@ethiopic/fonts/dom";
import { externalLink, h, replace, srOnly, uniqueId } from "./dom.js";
import { fontFaceRules } from "./fonts.js";
import { siteFooter, siteHeader } from "./layout.js";
import {
  CATEGORY_LABELS,
  detailsPanel,
  licensePanel,
  recommendedStack,
  usagePanel,
} from "./panels.js";

// ---------------------------------------------------------------------------------------------
// State

interface Filters {
  category: FontCategory | "";
  language: string;
  variableOnly: boolean;
  fullCoverage: boolean;
  showSystem: boolean;
}

interface State {
  fontId: string;
  sampleId: string;
  customText: string;
  customLang: string;
  size: number;
  weight: number;
  width: number;
  lineHeight: number;
  italic: boolean;
  block: EthiopicBlockId;
  filters: Filters;
}

const CUSTOM = "custom";
/** Matches the CSS breakpoint where the font list becomes a horizontal strip. */
const NARROW = matchMedia("(max-width: 900px)");
const params = new URLSearchParams(location.search);
const initialFont =
  FONT_FAMILIES.find((font) => font.id === params.get("font")) ?? FONT_FAMILIES[0];
if (!initialFont) throw new Error("The font catalog is empty.");

const state: State = {
  fontId: initialFont.id,
  sampleId:
    params.get("sample") === CUSTOM
      ? CUSTOM
      : (getSampleText(params.get("sample") ?? "")?.id ?? "udhr-1-am"),
  customText: "",
  customLang: "am",
  size: 36,
  weight: 400,
  width: 100,
  lineHeight: 1.8,
  italic: false,
  block: "ethiopic",
  filters: {
    category: "",
    language: "",
    variableOnly: false,
    fullCoverage: false,
    showSystem: true,
  },
};

const loader = createFontLoader();
let loadToken = 0;

function currentFont(): FontFamily {
  return FONT_FAMILIES.find((font) => font.id === state.fontId) ?? (initialFont as FontFamily);
}

function weightRange(font: FontFamily): { min: number; max: number; step: number } {
  if (font.kind === "system") {
    const weights = font.installs.flatMap((install) => install.weights);
    return { min: Math.min(...weights), max: Math.max(...weights), step: 100 };
  }
  const axis = font.axes.find((entry) => entry.tag === "wght");
  if (axis) return { min: axis.min, max: axis.max, step: 1 };
  return { min: Math.min(...font.weights), max: Math.max(...font.weights), step: 100 };
}

function widthAxis(font: FontFamily) {
  return font.kind === "web" ? font.axes.find((entry) => entry.tag === "wdth") : undefined;
}

function hasItalic(font: FontFamily): boolean {
  return font.kind === "web" && font.styles.includes("italic");
}

/** Keeps the settings valid for the selected font. */
function clampToFont(font: FontFamily): void {
  const { min, max } = weightRange(font);
  state.weight = Math.min(max, Math.max(min, state.weight));
  const width = widthAxis(font);
  state.width = width ? Math.min(width.max, Math.max(width.min, state.width)) : 100;
  if (!hasItalic(font)) state.italic = false;
}

// ---------------------------------------------------------------------------------------------
// Font loading

/** Whether a system font is installed: text measures differently with it than without it. */
function isInstalled(family: string): boolean {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return false;
  const text = "ሀለሐመሠረሰሸ abcdefg";
  return ["monospace", "serif"].some((fallback) => {
    context.font = `48px ${fallback}`;
    const without = context.measureText(text).width;
    context.font = `48px ${quoteFontFamily(family)}, ${fallback}`;
    return context.measureText(text).width !== without;
  });
}

async function loadSelectedFont(): Promise<void> {
  const font = currentFont();
  const token = ++loadToken;
  if (font.kind === "system") {
    const installed = font.installs.some((install) => isInstalled(install.family));
    setStatus(
      installed
        ? `${font.family} is installed on this device.`
        : `${font.family} isn't installed on this device, so the preview shows a fallback font.`,
      installed ? "ok" : "warning",
    );
    return;
  }
  const rules = fontFaceRules(font);
  setStatus(`Loading ${font.family}…`, "busy");
  try {
    await loader.loadAll(rules);
    if (token !== loadToken) return;
    setStatus(`${font.family} loaded: ${rules.length} file${rules.length === 1 ? "" : "s"}.`, "ok");
  } catch {
    if (token !== loadToken) return;
    setStatus(`Couldn't load ${font.family}. The preview shows a fallback font.`, "error");
  }
}

// ---------------------------------------------------------------------------------------------
// Layout

const statusLine = h("p", { class: "status", attrs: { role: "status", "aria-live": "polite" } });
function setStatus(text: string, kind: "busy" | "ok" | "warning" | "error"): void {
  statusLine.textContent = text;
  statusLine.dataset.kind = kind;
}

const fontList = h("div", { class: "font-list" });
const resultCount = h("p", { class: "result-count", attrs: { "aria-live": "polite" } });
const fontTitle = h("h2", { class: "font-title", attrs: { id: "font-title" } });
const fontSummary = h("p", { class: "font-summary" });
const controls = h("div", { class: "controls" });
const previewArea = h("div", { class: "preview-area" });
const previewSource = h("p", { class: "source" });
const weightsArea = h("div", { class: "weights" });
const compareArea = h("div", { class: "compare" });
const charactersArea = h("div", { class: "characters" });
const detailsArea = h("div");
const licenseArea = h("div");
const usageArea = h("div");

function section(id: string, title: string, children: (Node | null)[]): HTMLElement {
  const headingId = `${id}-heading`;
  return h("section", { class: "panel", attrs: { id, "aria-labelledby": headingId } }, [
    h("h3", { text: title, attrs: { id: headingId } }),
    ...children,
  ]);
}

function labelled(
  label: string,
  control: HTMLElement,
  extra?: Node,
  className = "field",
): HTMLElement {
  const id = control.id || uniqueId("control");
  control.id = id;
  return h("div", { class: className }, [
    h("label", { text: label, attrs: { for: id } }),
    control,
    extra ?? null,
  ]);
}

function select(
  options: readonly { value: string; label: string }[],
  value: string,
  onChange: (value: string) => void,
) {
  const element = h(
    "select",
    { on: { change: () => onChange(element.value) } },
    options.map((option) => h("option", { text: option.label, attrs: { value: option.value } })),
  );
  element.value = value;
  return element;
}

function checkbox(
  label: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
): HTMLElement {
  const input = h("input", {
    attrs: { type: "checkbox" },
    on: { change: () => onChange(input.checked) },
  });
  input.checked = checked;
  return h("label", { class: "check" }, [input, label]);
}

function buildFilters(): HTMLElement {
  const categories = [
    ...new Set(FONT_FAMILIES.flatMap((font) => (font.kind === "web" ? [font.category] : []))),
  ];
  const languages = BUILT_IN_LANGUAGES.filter((language) =>
    MEASURED_LANGUAGES.includes(language.id),
  );
  const update = (change: Partial<Filters>) => {
    Object.assign(state.filters, change);
    renderFontList();
  };
  return h(
    "form",
    {
      class: "filters",
      attrs: { "aria-label": "Filter fonts" },
      on: { submit: (event) => event.preventDefault() },
    },
    [
      labelled(
        "Category",
        select(
          [
            { value: "", label: "All categories" },
            ...categories.map((category) => ({
              value: category,
              label: CATEGORY_LABELS[category] ?? category,
            })),
          ],
          state.filters.category,
          (value) => update({ category: value as FontCategory | "" }),
        ),
      ),
      labelled(
        "Supports",
        select(
          [
            { value: "", label: "Any language" },
            ...languages.map((language) => ({
              value: language.id,
              label: language.nativeName
                ? `${language.name} (${language.nativeName})`
                : language.name,
            })),
          ],
          state.filters.language,
          (value) => update({ language: value }),
        ),
      ),
      checkbox("Variable fonts only", state.filters.variableOnly, (variableOnly) =>
        update({ variableOnly }),
      ),
      checkbox("Every Ethiopic character", state.filters.fullCoverage, (fullCoverage) =>
        update({ fullCoverage }),
      ),
      checkbox("Include system fonts", state.filters.showSystem, (showSystem) =>
        update({ showSystem }),
      ),
    ],
  );
}

function fontMeta(font: FontFamily): string {
  if (font.kind === "system") return `System font · ${font.vendor}`;
  const { min, max } = weightRange(font);
  const weights = min === max ? `${min}` : `${min}–${max}`;
  return `${CATEGORY_LABELS[font.category] ?? font.category} · ${weights}${font.axes.length > 0 ? " · variable" : ""}`;
}

function renderFontList(): void {
  const { category, language, variableOnly, fullCoverage, showSystem } = state.filters;
  const query: FontQuery = {
    ...(category ? { category } : {}),
    ...(language ? { language } : {}),
    ...(variableOnly ? { variable: true } : {}),
    ...(fullCoverage ? { fullCoverage: true } : {}),
    ...(showSystem ? {} : { kind: "web" as const }),
  };
  const fonts = findFonts(FONT_FAMILIES, query);
  resultCount.textContent = `${fonts.length} of ${FONT_FAMILIES.length} fonts`;
  fontList.replaceChildren(
    ...fonts.map((font) => {
      const input = h("input", {
        attrs: { type: "radio", name: "font", value: font.id },
        on: { change: () => selectFont(font.id) },
      });
      input.checked = font.id === state.fontId;
      const partial =
        font.kind === "web" && font.coverage && font.coverage.covered < font.coverage.total;
      return h("label", { class: "font-option" }, [
        input,
        h("span", { class: "font-option-text" }, [
          h("span", { class: "font-option-name", text: font.family }),
          h("span", { class: "font-option-meta", text: fontMeta(font) }),
          partial && font.coverage
            ? h("span", {
                class: "badge badge-warning",
                text: `${font.coverage.covered}/${font.coverage.total} Ethiopic`,
              })
            : null,
        ]),
      ]);
    }),
  );
  if (fonts.length === 0) {
    fontList.append(h("p", { class: "empty", text: "No font matches these filters." }));
  }
  if (NARROW.matches) {
    // Scroll only the strip, so the selected font is visible without moving the page.
    const selected = fontList.querySelector("input:checked")?.closest("label");
    if (selected) fontList.scrollLeft = selected.offsetLeft - fontList.offsetLeft;
  }
}

function range(
  label: string,
  value: number,
  options: {
    min: number;
    max: number;
    step: number;
    unit?: string;
    disabled?: boolean;
    note?: string;
  },
  onInput: (value: number) => void,
): HTMLElement {
  const output = h("output", { text: `${value}${options.unit ?? ""}${options.note ?? ""}` });
  const input = h("input", {
    attrs: {
      id: uniqueId("range"),
      type: "range",
      min: options.min,
      max: options.max,
      step: options.step,
      disabled: options.disabled,
    },
    on: {
      input: () => {
        const next = Number(input.value);
        output.textContent = `${next}${options.unit ?? ""}`;
        onInput(next);
      },
    },
  });
  input.value = String(value);
  output.htmlFor.add(input.id);
  return labelled(label, input, output);
}

function renderControls(): void {
  const font = currentFont();
  const weights = weightRange(font);
  const width = widthAxis(font);
  const samples = [
    ...SAMPLE_TEXTS.map((sample) => ({ value: sample.id, label: sample.label })),
    { value: CUSTOM, label: "Your own text" },
  ];
  const customFields =
    state.sampleId === CUSTOM
      ? [
          labelled(
            "Text",
            (() => {
              const area = h("textarea", {
                attrs: {
                  rows: 3,
                  lang: state.customLang,
                  placeholder: "ጽሑፍዎን እዚህ ይጻፉ — or type in English",
                },
                on: {
                  input: () => {
                    state.customText = area.value;
                    renderPreview();
                  },
                },
              });
              area.value = state.customText;
              return area;
            })(),
          ),
          labelled(
            "Language of the text",
            select(
              [
                ...BUILT_IN_LANGUAGES.map((language) => ({
                  value: language.tag,
                  label: language.name,
                })),
                { value: "en", label: "English" },
              ],
              state.customLang,
              (value) => {
                state.customLang = value;
                renderControls();
                renderPreview();
              },
            ),
          ),
        ]
      : [];
  replace(controls, [
    labelled(
      "Sample",
      select(samples, state.sampleId, (value) => {
        state.sampleId = value;
        renderControls();
        renderPreview();
      }),
      undefined,
      "field field-wide",
    ),
    ...customFields,
    range("Size", state.size, { min: 12, max: 120, step: 1, unit: "px" }, (value) => {
      state.size = value;
      applyStyles();
    }),
    range(
      "Weight",
      state.weight,
      {
        ...weights,
        ...(weights.min === weights.max ? { disabled: true, note: " (the only weight)" } : {}),
      },
      (value) => {
        state.weight = value;
        applyStyles();
      },
    ),
    width
      ? range(
          "Width",
          state.width,
          { min: width.min, max: width.max, step: 0.5, unit: "%" },
          (value) => {
            state.width = value;
            applyStyles();
          },
        )
      : null,
    range("Line height", state.lineHeight, { min: 1, max: 2.6, step: 0.05 }, (value) => {
      state.lineHeight = value;
      applyStyles();
    }),
    hasItalic(font)
      ? checkbox("Italic", state.italic, (italic) => {
          state.italic = italic;
          applyStyles();
        })
      : null,
  ]);
}

// ---------------------------------------------------------------------------------------------
// Previews

/** Elements showing text in the selected font, restyled whenever a setting changes. */
const styled = new Set<HTMLElement>();

function fontText(
  element: HTMLElement,
  options: { fixedSize?: boolean; weight?: number } = {},
): HTMLElement {
  element.classList.add("font-text");
  if (options.fixedSize) element.dataset.fixedSize = "";
  if (options.weight !== undefined) element.dataset.weight = String(options.weight);
  styled.add(element);
  return element;
}

function applyStyles(): void {
  const font = currentFont();
  const stack = recommendedStack(font);
  for (const element of styled) {
    if (!element.isConnected) {
      styled.delete(element);
      continue;
    }
    element.style.fontFamily = stack;
    element.style.fontWeight = element.dataset.weight ?? String(state.weight);
    element.style.fontStretch = `${state.width}%`;
    element.style.fontStyle = state.italic ? "italic" : "normal";
    element.style.lineHeight = String(state.lineHeight);
    if (element.dataset.fixedSize === undefined) element.style.fontSize = `${state.size}px`;
  }
}

function sampleSegments(sample: SampleText): HTMLElement[] {
  return sample.segments.map((segment) =>
    h("span", { text: segment.text, attrs: { lang: segment.lang } }),
  );
}

function renderPreview(): void {
  const sample = getSampleText(state.sampleId);
  const text = h("p", { class: "preview-text", attrs: { id: "preview-text" } });
  if (sample) {
    text.append(...sampleSegments(sample));
    previewSource.replaceChildren(
      ...(sample.source ? ["Source: ", externalLink(sample.source.url, sample.source.title)] : []),
      sample.note ? `${sample.source ? ". " : ""}${sample.note}` : "",
    );
  } else {
    text.lang = state.customLang;
    text.textContent = state.customText || "ጽሑፍዎን ከላይ ይጻፉ።";
    previewSource.replaceChildren();
  }
  previewArea.replaceChildren(fontText(text));
  applyStyles();
}

const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

function renderWeights(): void {
  const font = currentFont();
  const weights =
    font.kind === "web"
      ? font.weights
      : [...new Set(font.installs.flatMap((install) => install.weights))].sort((a, b) => a - b);
  replace(weightsArea, [
    h(
      "ul",
      { class: "weight-list" },
      weights.map((weight) =>
        h("li", { class: "weight-row" }, [
          h("span", {
            class: "weight-label",
            text: `${weight} ${WEIGHT_NAMES[weight] ?? ""}`.trim(),
          }),
          fontText(
            h("span", { class: "weight-sample" }, [
              h("span", { text: "የሰው ልጅ ሁሉ ሲወለድ ነጻ", attrs: { lang: "am" } }),
              " ",
              h("span", { text: "All human beings are born free", attrs: { lang: "en" } }),
            ]),
            { fixedSize: true, weight },
          ),
        ]),
      ),
    ),
    weights.length === 1
      ? h("p", {
          class: "note",
          text: `${font.family} has one weight. Browsers imitate bold by thickening the outlines, which can fill in the small counters of Ethiopic letters: consider font-synthesis: none.`,
        })
      : null,
  ]);
  applyStyles();
}

function renderCompare(): void {
  const english = getSampleText("udhr-1-en");
  const amharic = getSampleText("udhr-1-am");
  if (!english || !amharic) return;
  const column = (title: string, sample: SampleText) =>
    h("figure", { class: "compare-column" }, [
      h("figcaption", { text: title }),
      fontText(h("p", {}, sampleSegments(sample)), { fixedSize: true }),
    ]);
  compareArea.replaceChildren(
    column("Latin", english),
    column("Ethiopic", amharic),
    h("div", { class: "compare-line" }, [
      h("p", { class: "compare-caption", text: "On one line, to compare heights and weight:" }),
      fontText(
        h("p", { class: "compare-mixed" }, [
          h("span", { text: "Hamburg ", attrs: { lang: "en" } }),
          h("span", { text: "ሀምቡርግ ", attrs: { lang: "am" } }),
          h("span", { text: "Addis Ababa ", attrs: { lang: "en" } }),
          h("span", { text: "አዲስ አበባ", attrs: { lang: "am" } }),
        ]),
        { fixedSize: true },
      ),
    ]),
  );
  applyStyles();
}

function codePointLabel(codePoint: number): string {
  return codePoint.toString(16).toUpperCase().padStart(4, "0");
}

function renderCharacters(): void {
  const font = currentFont();
  const coverage = font.kind === "web" ? font.coverage : undefined;
  const summary = coverage
    ? h(
        "ul",
        { class: "coverage-bars" },
        ETHIOPIC_BLOCKS.map((block) => {
          const entry = coverage.blocks.find((item) => item.block === block.id);
          const covered = entry?.covered ?? 0;
          const id = uniqueId("meter");
          return h("li", {}, [
            h("span", { class: "coverage-name", text: block.name, attrs: { id } }),
            h("meter", {
              attrs: { min: 0, max: block.assigned, value: covered, "aria-labelledby": id },
            }),
            h("span", { class: "coverage-count", text: `${covered} / ${block.assigned}` }),
          ]);
        }),
      )
    : h("p", {
        class: "note",
        text: "Coverage isn't measured for system fonts: the grid shows what this device renders.",
      });

  const blockSelect = select(
    ETHIOPIC_BLOCKS.map((block) => ({
      value: block.id,
      label: `${block.name} (U+${codePointLabel(block.start)}–${codePointLabel(block.end)})`,
    })),
    state.block,
    (value) => {
      state.block = value as EthiopicBlockId;
      renderCharacters();
    },
  );
  const missing = coverage?.missing ?? [];
  const characters = getBlockCharacters(state.block);
  const missingCount = characters.filter((character) =>
    isInRanges(character.codePointAt(0) ?? 0, missing),
  ).length;
  const grid = h(
    "ul",
    { class: "char-grid", attrs: { lang: "und-Ethi" } },
    characters.map((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      const absent = isInRanges(codePoint, missing);
      // The three combining marks (U+135D–135F) are shown on a dotted circle, as in Unicode charts.
      const shown = codePoint >= 0x135d && codePoint <= 0x135f ? `◌${character}` : character;
      return h("li", { class: absent ? "char missing" : "char" }, [
        fontText(h("span", { class: "char-glyph", text: shown }), { fixedSize: true }),
        h("span", { class: "char-code", text: codePointLabel(codePoint), attrs: { lang: "en" } }),
        absent ? srOnly(" (not in this font)") : null,
      ]);
    }),
  );
  charactersArea.replaceChildren(
    summary,
    labelled("Block", blockSelect),
    h("p", {
      class: "note",
      text:
        missingCount > 0
          ? `${missingCount} of ${characters.length} characters in this block aren't in ${font.family}: they're marked, and shown in a fallback font.`
          : `${characters.length} assigned characters.`,
    }),
    grid,
  );
  applyStyles();
}

function renderFontInfo(): void {
  const font = currentFont();
  fontTitle.textContent = font.family;
  fontSummary.textContent = font.description;
  detailsArea.replaceChildren(detailsPanel(font));
  licenseArea.replaceChildren(licensePanel(font));
  usageArea.replaceChildren(usagePanel(font));
  document.title = `${font.family} · Ethiopic Font Playground`;
}

function selectFont(id: string): void {
  state.fontId = id;
  const font = currentFont();
  clampToFont(font);
  const url = new URL(location.href);
  url.searchParams.set("font", id);
  history.replaceState(null, "", url);
  renderFontInfo();
  renderControls();
  renderPreview();
  renderWeights();
  renderCompare();
  renderCharacters();
  void loadSelectedFont();
}

// ---------------------------------------------------------------------------------------------
// Page

function mount(): void {
  const header = siteHeader(
    "fonts",
    "Ethiopic Font Playground",
    "Fonts from @ethiopic/fonts, with coverage measured from the font files and licences checked at the source.",
  );
  const sidebar = h("aside", { class: "sidebar", attrs: { "aria-labelledby": "fonts-heading" } }, [
    h("h2", { text: "Fonts", attrs: { id: "fonts-heading" } }),
    h("details", { class: "filters-disclosure", attrs: { open: !NARROW.matches } }, [
      h("summary", { text: "Filters" }),
      buildFilters(),
    ]),
    resultCount,
    h("fieldset", { class: "font-fieldset" }, [
      h("legend", { class: "sr-only", text: "Font family" }),
      fontList,
    ]),
  ]);
  const main = h("main", { attrs: { id: "main", "aria-labelledby": "font-title" } }, [
    h("div", { class: "font-header" }, [fontTitle, fontSummary, statusLine]),
    h("section", { class: "panel controls-panel", attrs: { "aria-label": "Preview settings" } }, [
      controls,
    ]),
    section("preview", "Preview", [previewArea, previewSource]),
    section("weights", "Weights", [weightsArea]),
    section("compare", "Latin and Ethiopic", [compareArea]),
    section("characters", "Characters", [charactersArea]),
    h("div", { class: "panel-grid" }, [
      section("details", "About this font", [detailsArea]),
      section("license", "Licence", [licenseArea]),
    ]),
    section("usage", "Use it", [usageArea]),
  ]);
  const footer = siteFooter(
    "Fonts keep their own licences: see each font's Licence panel. The playground's code is MIT-licensed. Unicode 17.0.",
  );
  document.body.append(
    h("a", { class: "skip-link", text: "Skip to the preview", attrs: { href: "#preview" } }),
    header,
    h("div", { class: "layout" }, [sidebar, main]),
    footer,
  );
  renderFontList();
  selectFont(state.fontId);
}

mount();
