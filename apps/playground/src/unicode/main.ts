import "../styles.css";
import "@fontsource-variable/noto-sans-ethiopic";

import { formatCodePoint } from "@ethiopic/core";
import type { NormalizeEthiopicOptions } from "@ethiopic/text-utils";
import {
  analyzeScripts,
  countGraphemes,
  findEthiopicNumbers,
  formatEthiopicNumber,
  getEthiopicCharacterInfo,
  getGeneralCategory,
  getScriptRuns,
  isEthiopic,
  normalizeEthiopic,
  parseEthiopicBigInt,
  segmentSentences,
  splitWords,
  UCD_VERSION,
  validateEthiopicText,
} from "@ethiopic/text-utils";

import { h, replace } from "../dom.js";
import { siteFooter, siteHeader } from "../layout.js";
import { codeBlock } from "../panels.js";

// ---------------------------------------------------------------------------------------------
// Samples and state

interface Sample {
  readonly id: string;
  readonly label: string;
  readonly text: string;
}

const SAMPLES: readonly Sample[] = [
  {
    id: "mixed",
    label: "Amharic with English and numbers",
    text: "ሰላም፡ዓለም። Hello! በ፲፱፻፹፬ ዓ.ም. (1984) ተወለደ፡፡ዶ/ር ዓለሙ ደህና ነህ?",
  },
  {
    id: "marks",
    label: "Combining marks and astral characters",
    text: "ሰ፟ላ፝ም፞ \u{1e7e0}\u{1e7e1} ⶀ ꬁ",
  },
  {
    id: "problems",
    label: "Text with problems",
    text: "፟ሰላም቉ \ud800 ፡፡",
  },
  {
    id: "numerals",
    label: "Ethiopic numerals",
    text: "፩ ፲ ፻ ፼ ፲፱፻፹፬ ፳፻፲፰ ፻፼ ፼፫፼ ፩፻ ፩፪",
  },
];

const params = new URLSearchParams(location.search);
const initial = SAMPLES.find((sample) => sample.id === params.get("sample")) ?? SAMPLES[0];

let form: NonNullable<NormalizeEthiopicOptions["form"]> = "NFC";
let repairFullStops = false;
let periodEndsSentence = false;
let ethiopicLanguage = "am";

/** The characters table stops here, to keep the page fast on long pasted text. */
const CHARACTER_LIMIT = 200;

const INVISIBLE: Readonly<Record<string, string>> = {
  " ": "space",
  "\n": "line feed",
  "\r": "carriage return",
  "\t": "tab",
  "\u00a0": "no-break space",
  "\u200c": "zero width non-joiner",
  "\u200d": "zero width joiner",
};

// ---------------------------------------------------------------------------------------------
// Controls

const input = h("textarea", {
  class: "typing-area",
  attrs: {
    id: "unicode-input",
    rows: 4,
    lang: "am",
    spellcheck: "false",
    autocomplete: "off",
    "aria-describedby": "unicode-input-help",
  },
  on: { input: () => render() },
});
input.value = initial?.text ?? "";

const sampleSelect = h(
  "select",
  {
    attrs: { id: "sample-select" },
    on: {
      change: () => {
        input.value = SAMPLES.find((sample) => sample.id === sampleSelect.value)?.text ?? "";
        render();
      },
    },
  },
  SAMPLES.map((sample) => h("option", { text: sample.label, attrs: { value: sample.id } })),
);
sampleSelect.value = initial?.id ?? "";

const formSelect = h(
  "select",
  {
    attrs: { id: "form-select" },
    on: {
      change: () => {
        form = formSelect.value === "NFD" ? "NFD" : "NFC";
        render();
      },
    },
  },
  ["NFC", "NFD"].map((value) => h("option", { text: value, attrs: { value } })),
);

function checkbox(id: string, onChange: (checked: boolean) => void): HTMLInputElement {
  const element = h("input", {
    attrs: { type: "checkbox", id },
    on: { change: () => onChange(element.checked) },
  });
  return element;
}

const repairCheckbox = checkbox("repair-full-stops", (checked) => {
  repairFullStops = checked;
  render();
});
const periodCheckbox = checkbox("period-ends-sentence", (checked) => {
  periodEndsSentence = checked;
  render();
});

const languageSelect = h(
  "select",
  {
    attrs: { id: "language-select" },
    on: {
      change: () => {
        ethiopicLanguage = languageSelect.value;
        render();
      },
    },
  },
  (
    [
      ["am", "Amharic (am)"],
      ["ti", "Tigrinya (ti)"],
      ["gez", "Geʾez (gez)"],
    ] as const
  ).map(([value, text]) => h("option", { text, attrs: { value } })),
);

// ---------------------------------------------------------------------------------------------
// Output areas

const summaryList = h("dl", { class: "height-list", attrs: { id: "unicode-summary" } });
const characterNote = h("p", { class: "note", attrs: { id: "character-note" } });
const characterBody = h("tbody", { attrs: { id: "character-rows" } });
const issueArea = h("div", { attrs: { id: "issues" } });
const normalizedOutput = h("output", {
  class: "converted",
  attrs: {
    id: "normalized-output",
    for: "unicode-input form-select repair-full-stops",
    lang: "am",
  },
});
const normalizedNote = h("p", { class: "note", attrs: { id: "normalized-note" } });
const numberArea = h("div", { attrs: { id: "numbers-found" } });
const wordList = h("ol", { class: "chip-list", attrs: { id: "word-list", lang: "am" } });
const sentenceList = h("ol", {
  class: "sentence-list",
  attrs: { id: "sentence-list", lang: "am" },
});
const runList = h("ol", { class: "chip-list", attrs: { id: "run-list" } });

// Number converter: digits to Ethiopic numerals and back.
const numberInput = h("input", {
  attrs: {
    id: "number-input",
    type: "text",
    inputmode: "numeric",
    value: "2018",
    autocomplete: "off",
  },
  on: { input: () => renderConverter() },
});
const numberOutput = h("output", {
  class: "converted",
  attrs: { id: "number-output", for: "number-input", lang: "am" },
});
const numeralInput = h("input", {
  attrs: { id: "numeral-input", type: "text", lang: "am", value: "፲፱፻፹፬", autocomplete: "off" },
  on: { input: () => renderConverter() },
});
const numeralOutput = h("output", { attrs: { id: "numeral-output", for: "numeral-input" } });

// ---------------------------------------------------------------------------------------------
// Rendering

function describeRow(character: string): HTMLTableRowElement {
  const codePoint = character.codePointAt(0) ?? 0;
  const info = getEthiopicCharacterInfo(codePoint);
  const invisible = INVISIBLE[character];
  const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
  const shown = invisible ?? (isSurrogate ? "lone surrogate" : character);
  const details = info
    ? [
        info.kind,
        info.order === undefined ? null : `order ${info.order}`,
        info.numericValue === undefined ? null : `value ${info.numericValue}`,
        info.chartGroup,
      ]
        .filter((part) => part !== null)
        .join(" · ")
    : "";
  return h("tr", {}, [
    h("td", {}, [
      h("span", {
        class: invisible || isSurrogate ? "unicode-named" : "unicode-char",
        text: shown,
        attrs: { lang: invisible || isSurrogate ? "en" : info ? "am" : undefined },
      }),
    ]),
    h("td", {}, [h("code", { text: formatCodePoint(codePoint) })]),
    h("td", { text: info?.name ?? "" }),
    h("td", {}, [
      h("code", { text: info?.generalCategory ?? getGeneralCategory(codePoint) ?? "" }),
    ]),
    h("td", { text: details }),
  ]);
}

function summaryEntry(term: string, value: string, id?: string): Node[] {
  return [h("dt", { text: term }), h("dd", { text: value, attrs: { id } })];
}

function renderSummary(text: string): void {
  const scripts = analyzeScripts(text);
  const codePoints = [...text].length;
  replace(summaryList, [
    ...summaryEntry("Code points", String(codePoints), "count-code-points"),
    ...summaryEntry("UTF-16 code units (.length)", String(text.length), "count-units"),
    ...summaryEntry("User-perceived characters", String(countGraphemes(text)), "count-graphemes"),
    ...summaryEntry(
      "Scripts",
      `Ethiopic ${scripts.ethiopic}, Latin ${scripts.latin}, other ${scripts.other}, shared ${scripts.common}`,
      "count-scripts",
    ),
    ...summaryEntry(
      "Ethiopic share of letters",
      `${Math.round(scripts.ethiopicRatio * 100)}%`,
      "ethiopic-ratio",
    ),
    ...summaryEntry(
      "Written in Ethiopic (isEthiopic)",
      isEthiopic(text) ? "Yes" : "No",
      "is-ethiopic",
    ),
    ...summaryEntry("Words and numbers", String(splitWords(text).length), "count-words"),
  ]);
}

function renderCharacters(text: string): void {
  const characters = [...text];
  const shown = characters.slice(0, CHARACTER_LIMIT);
  characterNote.textContent =
    characters.length === 0
      ? "Type or paste text above to inspect its characters."
      : characters.length > CHARACTER_LIMIT
        ? `The first ${CHARACTER_LIMIT} of ${characters.length} code points.`
        : `${characters.length} code points. Names are from the Unicode ${UCD_VERSION} Character Database for Ethiopic characters.`;
  replace(characterBody, shown.map(describeRow));
}

function renderIssues(text: string): void {
  const issues = validateEthiopicText(text);
  replace(
    issueArea,
    issues.length === 0
      ? [h("p", { class: "note", text: "No problems found." })]
      : [
          h(
            "ul",
            { class: "issue-list" },
            issues.map((issue) =>
              h("li", { class: `issue issue-${issue.severity}` }, [
                h("span", { class: "issue-severity", text: issue.severity }),
                h("code", { text: issue.code }),
                ` at ${issue.index}: ${issue.message}`,
              ]),
            ),
          ),
        ],
  );
}

function renderNormalization(text: string): void {
  const normalized = normalizeEthiopic(text, { form, repairFullStops });
  normalizedOutput.textContent = normalized;
  normalizedNote.textContent =
    normalized === text
      ? "Unchanged: the text is already normalized."
      : `Changed: ${[...text].length} code points became ${[...normalized].length}.`;
}

function renderNumbers(text: string): void {
  const numbers = findEthiopicNumbers(text);
  replace(
    numberArea,
    numbers.length === 0
      ? [h("p", { class: "note", text: "The text has no Ethiopic numerals." })]
      : [
          h(
            "div",
            {
              class: "table-scroll",
              attrs: { tabindex: 0, role: "region", "aria-label": "Numbers in the text" },
            },
            [
              h("table", { class: "key-chart" }, [
                h("caption", { text: "Every run of Ethiopic numerals in the text." }),
                h("thead", {}, [
                  h("tr", {}, [
                    h("th", { text: "Numerals", attrs: { scope: "col" } }),
                    h("th", { text: "Value", attrs: { scope: "col" } }),
                    h("th", { text: "Spelling", attrs: { scope: "col" } }),
                  ]),
                ]),
                h(
                  "tbody",
                  {},
                  numbers.map((match) =>
                    h("tr", {}, [
                      h("td", { text: match.text, attrs: { lang: "am" } }),
                      h("td", {
                        text: match.value === undefined ? "not a number" : String(match.value),
                      }),
                      h("td", {
                        text: match.canonical
                          ? "canonical"
                          : match.value === undefined
                            ? "malformed"
                            : "non-canonical",
                      }),
                    ]),
                  ),
                ),
              ]),
            ],
          ),
        ],
  );
}

function renderConverter(): void {
  const digits = numberInput.value.trim();
  if (/^[1-9][0-9]*$/.test(digits)) {
    numberOutput.textContent = formatEthiopicNumber(BigInt(digits));
  } else {
    numberOutput.textContent = "Enter a whole number from 1 up (Ethiopic numerals have no zero).";
  }
  const value = parseEthiopicBigInt(numeralInput.value.trim(), { strict: false });
  numeralOutput.textContent =
    value === undefined ? "Not a number in Ethiopic numerals." : value.toLocaleString("en-US");
}

function renderSegments(text: string): void {
  replace(
    wordList,
    splitWords(text).map((word) => h("li", { text: word })),
  );
  replace(
    sentenceList,
    segmentSentences(text, { periodEndsSentence })
      .map((segment) => segment.text.trim())
      .filter((sentence) => sentence !== "")
      .map((sentence) => h("li", { text: sentence })),
  );
  replace(
    runList,
    getScriptRuns(text, { languages: { ethiopic: ethiopicLanguage, latin: "en" } }).map((run) =>
      h("li", { class: `run run-${run.script}`, attrs: { lang: run.lang } }, [
        h("span", { class: "run-label", text: run.lang ?? run.script, attrs: { lang: "en" } }),
        h("span", { text: run.text }),
      ]),
    ),
  );
}

function render(): void {
  const text = input.value;
  renderSummary(text);
  renderCharacters(text);
  renderIssues(text);
  renderNormalization(text);
  renderNumbers(text);
  renderSegments(text);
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

function field(label: string, control: HTMLElement): HTMLElement {
  return h("div", { class: "field" }, [
    h("label", { text: label, attrs: { for: control.id } }),
    control,
  ]);
}

const USAGE = `import {
  formatEthiopicNumber,
  getEthiopicCharacterInfo,
  isEthiopic,
  normalizeEthiopic,
  splitWords,
  validateEthiopicText,
} from "@ethiopic/text-utils";

isEthiopic("ሰላም 2026!"); // true
getEthiopicCharacterInfo("ሷ")?.name; // "ETHIOPIC SYLLABLE SWA"
validateEthiopicText(text); // lone surrogates, unassigned code points, marks without a base…
normalizeEthiopic("ሰላም፡፡", { repairFullStops: true }); // "ሰላም።"
formatEthiopicNumber(1984); // "፲፱፻፹፬"
splitWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // ["ሰላም", "ዓለም", "በ፲፱፻፹፬", "ዓ.ም."]`;

function mount(): void {
  const sidebar = h(
    "aside",
    { class: "sidebar", attrs: { "aria-labelledby": "settings-heading" } },
    [
      h("h2", { text: "Options", attrs: { id: "settings-heading" } }),
      h("div", { class: "control-group" }, [
        field("Sample text", sampleSelect),
        field("Normalization form", formSelect),
        h("label", { class: "check" }, [repairCheckbox, "Repair ፡፡ to ።"]),
        h("label", { class: "check" }, [periodCheckbox, "A period ends a sentence"]),
        field("Language of Ethiopic runs", languageSelect),
      ]),
    ],
  );
  const main = h("main", { attrs: { id: "main", "aria-labelledby": "page-title" } }, [
    h("div", { class: "font-header" }, [
      h("h2", { class: "font-title", text: "Inspect Ethiopic text", attrs: { id: "page-title" } }),
      h("p", {
        class: "font-summary",
        text: "Type or paste any text to see its characters, problems, numerals, words and sentences, as @ethiopic/text-utils sees them.",
      }),
    ]),
    section("text", "Text", [
      field("Text to inspect", input),
      h("p", {
        class: "note",
        attrs: { id: "unicode-input-help" },
        text: "Everything below updates as you type. Nothing leaves the page.",
      }),
      summaryList,
    ]),
    section("characters", "Characters", [
      characterNote,
      h(
        "div",
        {
          class: "table-scroll",
          attrs: { tabindex: 0, role: "region", "aria-label": "Characters" },
        },
        [
          h("table", { class: "key-chart character-table" }, [
            h("thead", {}, [
              h("tr", {}, [
                h("th", { text: "Character", attrs: { scope: "col" } }),
                h("th", { text: "Code point", attrs: { scope: "col" } }),
                h("th", { text: "Name", attrs: { scope: "col" } }),
                h("th", { text: "Category", attrs: { scope: "col" } }),
                h("th", { text: "Details", attrs: { scope: "col" } }),
              ]),
            ]),
            characterBody,
          ]),
        ],
      ),
    ]),
    section("problems", "Problems", [issueArea]),
    section("normalization", "Normalization", [
      h("p", {
        text: "normalizeEthiopic never changes an Ethiopic character and never merges letters that sound alike. It can repair full stops typed as two wordspaces.",
      }),
      h("p", { class: "converted-line" }, ["Result: ", normalizedOutput]),
      normalizedNote,
    ]),
    section("numerals", "Numerals", [
      numberArea,
      h("div", { class: "converter" }, [
        field("Number", numberInput),
        h("p", { class: "converted-line" }, ["In Ethiopic numerals: ", numberOutput]),
        field("Ethiopic numerals", numeralInput),
        h("p", { class: "converted-line" }, ["Value: ", numeralOutput]),
      ]),
    ]),
    section("segments", "Words, sentences and scripts", [
      h("h4", { text: "Words and numbers" }),
      wordList,
      h("h4", { text: "Sentences" }),
      sentenceList,
      h("h4", { text: "Script runs" }),
      runList,
    ]),
    section("code", "Code", [codeBlock("Usage", USAGE)]),
  ]);
  document.body.append(
    h("a", { class: "skip-link", text: "Skip to the text", attrs: { href: "#text" } }),
    siteHeader(
      "unicode",
      "Ethiopic Unicode Playground",
      "Character information, validation, normalization, numerals and segmentation from @ethiopic/text-utils.",
    ),
    h("div", { class: "layout" }, [sidebar, main]),
    siteFooter(
      `Character data from the Unicode ${UCD_VERSION} Character Database. The playground's code is MIT-licensed.`,
    ),
  );
  render();
  renderConverter();
}

mount();
