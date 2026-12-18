import "../styles.css";
import "@fontsource-variable/noto-sans-ethiopic";

import { EthiopicError, getLanguageRegistry } from "@ethiopic/core";
import { convertText, getKeyboardLayouts } from "@ethiopic/keyboard";
import {
  analyzeScripts,
  countGraphemes,
  formatEthiopicNumber,
  fromEthiopicNumerals,
  getEthiopicCharacterInfo,
  isEthiopic,
  normalizeEthiopic,
  parseEthiopicNumber,
  splitSentences,
  splitWords,
  toEthiopicNumerals,
  truncateText,
  validateEthiopicText,
} from "@ethiopic/text-utils";
import { createTypography, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";

import { h, replace } from "../dom.js";
import { siteFooter, siteHeader } from "../layout.js";
import { codeBlock } from "../panels.js";
import type { Framework, IntegrationSettings, PackageManager } from "./snippets.js";
import {
  formatValue,
  FRAMEWORKS,
  integrationFiles,
  installCommand,
  PACKAGE_EXAMPLES,
} from "./snippets.js";

// ---------------------------------------------------------------------------------------------
// Functions to try

interface ApiFunction {
  readonly id: string;
  readonly from: string;
  readonly summary: string;
  readonly inputLabel: string;
  readonly sample: string;
  readonly code: (input: string) => string;
  readonly run: (input: string) => unknown;
}

const quote = (text: string): string => JSON.stringify(text);

/** A number as JavaScript would read it, as a bigint when it is too large for a number. */
function toNumber(input: string): number | bigint {
  const trimmed = input.trim();
  if (/^[0-9]{16,}$/.test(trimmed)) return BigInt(trimmed);
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

function numberCode(input: string): string {
  const value = toNumber(input);
  return typeof value === "bigint" ? `${value}n` : String(value);
}

const FUNCTIONS: readonly ApiFunction[] = [
  {
    id: "convertText",
    from: "@ethiopic/keyboard",
    summary: "Converts Latin keystrokes to Ethiopic text with a keyboard layout.",
    inputLabel: "Keys",
    sample: "selam:: Tiena ysTlN",
    code: (input) => `convertText(${quote(input)}, { layout: ${quote(state.layout)} })`,
    run: (input) => convertText(input, { layout: state.layout }),
  },
  {
    id: "formatEthiopicNumber",
    from: "@ethiopic/text-utils",
    summary: "Writes a whole number from 1 up in Ethiopic numerals. The system has no zero.",
    inputLabel: "Number",
    sample: "1984",
    code: (input) => `formatEthiopicNumber(${numberCode(input)})`,
    run: (input) => formatEthiopicNumber(toNumber(input)),
  },
  {
    id: "parseEthiopicNumber",
    from: "@ethiopic/text-utils",
    summary: "Reads a number written in Ethiopic numerals.",
    inputLabel: "Ethiopic numerals",
    sample: "፲፱፻፹፬",
    code: (input) => `parseEthiopicNumber(${quote(input)})`,
    run: (input) => parseEthiopicNumber(input),
  },
  {
    id: "toEthiopicNumerals",
    from: "@ethiopic/text-utils",
    summary: "Rewrites whole numbers in text with Ethiopic numerals, leaving decimals alone.",
    inputLabel: "Text",
    sample: "በ2026 ዓ.ም. 3.5 kg",
    code: (input) => `toEthiopicNumerals(${quote(input)})`,
    run: (input) => toEthiopicNumerals(input),
  },
  {
    id: "fromEthiopicNumerals",
    from: "@ethiopic/text-utils",
    summary: "Rewrites Ethiopic numerals in text with ASCII digits.",
    inputLabel: "Text",
    sample: "በ፲፱፻፹፬ ዓ.ም.",
    code: (input) => `fromEthiopicNumerals(${quote(input)})`,
    run: (input) => fromEthiopicNumerals(input),
  },
  {
    id: "isEthiopic",
    from: "@ethiopic/text-utils",
    summary: "Whether text is Ethiopic, allowing digits, spaces and shared punctuation.",
    inputLabel: "Text",
    sample: "ሰላም 2026!",
    code: (input) => `isEthiopic(${quote(input)})`,
    run: (input) => isEthiopic(input),
  },
  {
    id: "analyzeScripts",
    from: "@ethiopic/text-utils",
    summary: "Counts characters by script.",
    inputLabel: "Text",
    sample: "ሰላም Hello 123",
    code: (input) => `analyzeScripts(${quote(input)})`,
    run: (input) => analyzeScripts(input),
  },
  {
    id: "splitWords",
    from: "@ethiopic/text-utils",
    summary: "Splits text into words, keeping Ethiopic numbers and abbreviations whole.",
    inputLabel: "Text",
    sample: "ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም. ዶ/ር ዓለሙ",
    code: (input) => `splitWords(${quote(input)})`,
    run: (input) => splitWords(input),
  },
  {
    id: "splitSentences",
    from: "@ethiopic/text-utils",
    summary: "Splits text into sentences at ። ፧ ? ! and two wordspaces.",
    inputLabel: "Text",
    sample: "ሰላም ነህ? ደህና ነኝ። እሺ፡፡",
    code: (input) => `splitSentences(${quote(input)})`,
    run: (input) => splitSentences(input),
  },
  {
    id: "normalizeEthiopic",
    from: "@ethiopic/text-utils",
    summary: "Normalizes text (NFC) without merging letters, and repairs ፡፡ on request.",
    inputLabel: "Text",
    sample: "ሰላም፡፡",
    code: (input) => `normalizeEthiopic(${quote(input)}, { repairFullStops: true })`,
    run: (input) => normalizeEthiopic(input, { repairFullStops: true }),
  },
  {
    id: "validateEthiopicText",
    from: "@ethiopic/text-utils",
    summary: "Lists problems: unassigned code points, marks without a base, split full stops…",
    inputLabel: "Text",
    sample: "፟ሰላም቉ ፡፡",
    code: (input) => `validateEthiopicText(${quote(input)})`,
    run: (input) => validateEthiopicText(input),
  },
  {
    id: "getEthiopicCharacterInfo",
    from: "@ethiopic/text-utils",
    summary: "The Unicode name, category, kind and vowel order of one character.",
    inputLabel: "Character",
    sample: "ሷ",
    code: (input) => `getEthiopicCharacterInfo(${quote(input)})`,
    run: (input) => getEthiopicCharacterInfo(input),
  },
  {
    id: "countGraphemes",
    from: "@ethiopic/text-utils",
    summary: "Counts user-perceived characters, keeping combining marks with their letter.",
    inputLabel: "Text",
    sample: "ሰ፟ላም",
    code: (input) => `countGraphemes(${quote(input)})`,
    run: (input) => countGraphemes(input),
  },
  {
    id: "truncateText",
    from: "@ethiopic/text-utils",
    summary: "Shortens text to a number of user-perceived characters, with an ellipsis.",
    inputLabel: "Text",
    sample: "ሰላም፡ዓለም፡እንዴት፡ናችሁ",
    code: (input) => `truncateText(${quote(input)}, 8)`,
    run: (input) => truncateText(input, 8),
  },
];

// ---------------------------------------------------------------------------------------------
// State

const params = new URLSearchParams(location.search);
const layouts = getKeyboardLayouts().list();
const languages = getLanguageRegistry().list();

const state: IntegrationSettings & { fn: ApiFunction } = {
  fn: FUNCTIONS.find((entry) => entry.id === params.get("fn")) ?? FUNCTIONS[0]!,
  framework: (FRAMEWORKS.find((entry) => entry.id === params.get("framework"))?.id ??
    "react") as Framework,
  packageManager: "pnpm",
  layout: layouts[0]?.id ?? "amharic-mnemonic",
  preset: "general-web",
  language: "am",
  languageTag: "am",
};

function describeError(error: unknown): string {
  if (error instanceof EthiopicError) return `${error.name} (${error.code}): ${error.message}`;
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

// ---------------------------------------------------------------------------------------------
// Controls

function select(
  id: string,
  options: readonly { value: string; label: string }[],
  value: string,
  onChange: (value: string) => void,
): HTMLSelectElement {
  const element = h(
    "select",
    { attrs: { id } },
    options.map((option) =>
      h("option", {
        text: option.label,
        attrs: { value: option.value, selected: option.value === value },
      }),
    ),
  );
  element.addEventListener("change", () => onChange(element.value));
  return element;
}

function field(label: string, control: HTMLElement): HTMLElement {
  return h("div", { class: "field" }, [
    h("label", { text: label, attrs: { for: control.id } }),
    control,
  ]);
}

const functionSelect = select(
  "api-function",
  FUNCTIONS.map((entry) => ({ value: entry.id, label: entry.id })),
  state.fn.id,
  (value) => {
    state.fn = FUNCTIONS.find((entry) => entry.id === value) ?? state.fn;
    apiInput.value = state.fn.sample;
    renderTry();
  },
);
const apiInputLabel = h("label", { attrs: { for: "api-input" } });
const apiInput = h("input", {
  attrs: { id: "api-input", type: "text", lang: "am", spellcheck: "false", autocomplete: "off" },
});
apiInput.value = state.fn.sample;
apiInput.addEventListener("input", () => renderTry());
const apiSummary = h("p", { attrs: { id: "api-summary" } });
const apiCall = h("code", { attrs: { id: "api-call" } });
const apiOutput = h("code", { attrs: { id: "api-output" } });
const apiOutputBlock = h(
  "pre",
  {
    class: "api-output",
    attrs: { tabindex: 0, "aria-live": "polite", "aria-labelledby": "api-result-heading" },
  },
  [apiOutput],
);

const layoutSelect = select(
  "api-layout",
  layouts.map((layout) => ({ value: layout.id, label: layout.name })),
  state.layout,
  (value) => {
    state.layout = value;
    renderTry();
    renderIntegration();
  },
);
const presetSelect = select(
  "api-preset",
  TYPOGRAPHY_PRESETS.map((preset) => ({ value: preset.id, label: preset.name })),
  state.preset,
  (value) => {
    state.preset = value;
    renderTypography();
    renderIntegration();
  },
);
const languageSelect = select(
  "api-language",
  languages.map((language) => ({
    value: language.id,
    label: language.nativeName ? `${language.name} (${language.nativeName})` : language.name,
  })),
  state.language,
  (value) => {
    state.language = value;
    state.languageTag = languages.find((language) => language.id === value)?.tag ?? value;
    renderIntegration();
  },
);
const frameworkSelect = select(
  "api-framework",
  FRAMEWORKS.map((framework) => ({ value: framework.id, label: framework.label })),
  state.framework,
  (value) => {
    state.framework = value as Framework;
    renderIntegration();
  },
);
const managerSelect = select(
  "api-package-manager",
  ["pnpm", "npm", "yarn"].map((value) => ({ value, label: value })),
  state.packageManager,
  (value) => {
    state.packageManager = value as PackageManager;
    renderIntegration();
  },
);

const typographyArea = h("div", { attrs: { id: "typography-code" } });
const integrationArea = h("div", { attrs: { id: "integration-code" } });

// ---------------------------------------------------------------------------------------------
// Rendering

function renderTry(): void {
  const fn = state.fn;
  apiInputLabel.textContent = fn.inputLabel;
  apiSummary.textContent = `${fn.summary} From ${fn.from}.`;
  const input = apiInput.value;
  apiCall.textContent = fn.code(input);
  try {
    apiOutput.textContent = formatValue(fn.run(input));
    apiOutputBlock.classList.remove("api-error");
  } catch (error) {
    apiOutput.textContent = describeError(error);
    apiOutputBlock.classList.add("api-error");
  }
  const url = new URL(location.href);
  url.searchParams.set("fn", fn.id);
  history.replaceState(null, "", url);
}

function renderTypography(): void {
  const typography = createTypography({ preset: state.preset });
  replace(typographyArea, [
    codeBlock(
      "JavaScript",
      `import { createTypography } from "@ethiopic/typography";\n\nconst typography = createTypography({ preset: ${quote(state.preset)} });\ntypography.toStylesheet();`,
    ),
    codeBlock("Stylesheet", typography.toStylesheet()),
  ]);
}

function renderIntegration(): void {
  const files = integrationFiles(state);
  replace(integrationArea, [
    codeBlock("Install", installCommand(state)),
    ...files.map((file) => codeBlock(file.name, file.code, file.note ? [file.note] : [])),
  ]);
  const url = new URL(location.href);
  url.searchParams.set("framework", state.framework);
  history.replaceState(null, "", url);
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
      h("div", { class: "control-group" }, [
        field("Framework", frameworkSelect),
        field("Package manager", managerSelect),
        field("Keyboard layout", layoutSelect),
        field("Typography preset", presetSelect),
        field("Language", languageSelect),
      ]),
      h("p", {
        class: "note",
        text: "The code on this page follows these settings.",
      }),
    ],
  );
  const main = h("main", { attrs: { id: "main", "aria-labelledby": "page-title" } }, [
    h("div", { class: "font-header" }, [
      h("h2", { class: "font-title", text: "Try the APIs", attrs: { id: "page-title" } }),
      h("p", {
        class: "font-summary",
        text: "Call the toolkit's functions on your own input, generate typography CSS, and copy ready-to-use code for your framework.",
      }),
    ]),
    section("try", "Call a function", [
      h("div", { class: "api-controls" }, [
        field("Function", functionSelect),
        h("div", { class: "field" }, [apiInputLabel, apiInput]),
      ]),
      apiSummary,
      h("p", { class: "converted-line" }, ["Call: ", apiCall]),
      h("h4", { text: "Result", attrs: { id: "api-result-heading" } }),
      apiOutputBlock,
      h("p", {
        class: "note",
        text: "Everything runs in this page; nothing is sent anywhere.",
      }),
    ]),
    section("integration", "Add it to your project", [
      h("p", {
        text: "Install the packages, then add the code. Choose the framework, layout, preset and language in the settings.",
      }),
      integrationArea,
    ]),
    section("typography", "Typography CSS", [
      h("p", {}, [
        "The stylesheet for the preset in the settings. The ",
        h("a", { text: "typography page", attrs: { href: "./typography.html" } }),
        " lets you change every setting.",
      ]),
      typographyArea,
    ]),
    section(
      "packages",
      "Package examples",
      PACKAGE_EXAMPLES.map((example) => codeBlock(example.name, example.code)),
    ),
  ]);
  document.body.append(
    h("a", { class: "skip-link", text: "Skip to the functions", attrs: { href: "#try" } }),
    siteHeader(
      "api",
      "Ethiopic API Playground",
      "Try the toolkit's functions and copy code for your project",
    ),
    h("div", { class: "layout" }, [sidebar, main]),
    siteFooter(
      "Functions from @ethiopic/keyboard and @ethiopic/text-utils, CSS from @ethiopic/typography, and integration code for @ethiopic/react, @ethiopic/vue and @ethiopic/web-components.",
    ),
  );
  renderTry();
  renderTypography();
  renderIntegration();
}

mount();
