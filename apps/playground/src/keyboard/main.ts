import "../styles.css";
import "@fontsource-variable/noto-sans-ethiopic";

import type { KeyboardLayout } from "@ethiopic/core";
import { isVerifiedLayout } from "@ethiopic/core";
import type { AmharicMnemonicChart } from "@ethiopic/keyboard";
import { AMHARIC_MNEMONIC_CHART, convertText, getKeyboardLayouts } from "@ethiopic/keyboard";
import type { KeyboardController } from "@ethiopic/keyboard/dom";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

import { externalLink, h, replace } from "../dom.js";
import { siteFooter, siteHeader } from "../layout.js";
import { codeBlock } from "../panels.js";
import { describeText } from "./characters.js";

// ---------------------------------------------------------------------------------------------
// State

const layouts = getKeyboardLayouts().list();
const params = new URLSearchParams(location.search);
let layout: KeyboardLayout =
  layouts.find((entry) => entry.id === params.get("layout")) ?? (layouts[0] as KeyboardLayout);
let enabled = true;
let convertPaste = false;

/** Charts the page can show, by layout id. */
const CHARTS: Readonly<Record<string, AmharicMnemonicChart>> = {
  "amharic-mnemonic": AMHARIC_MNEMONIC_CHART,
};

// Typing must not be changed behind the typist's back: capitals select other letters (s ስ, S ጸ).
const TYPING_ATTRIBUTES = {
  lang: "am",
  spellcheck: "false",
  autocapitalize: "off",
  autocorrect: "off",
} as const;

// ---------------------------------------------------------------------------------------------
// Editors

const textarea = h("textarea", {
  class: "typing-area",
  attrs: {
    ...TYPING_ATTRIBUTES,
    id: "typing-field",
    rows: 5,
    autocomplete: "off",
    "aria-describedby": "typing-help",
  },
});
const editable = h("div", {
  class: "typing-area editable",
  attrs: {
    ...TYPING_ATTRIBUTES,
    id: "typing-editable",
    contenteditable: "true",
    role: "textbox",
    "aria-multiline": "true",
    "aria-labelledby": "editable-label",
    "aria-describedby": "typing-help",
  },
});

const keyboards: KeyboardController[] = [textarea, editable].map((element) =>
  attachKeyboard(element, { layout, enabled, convertPaste }),
);

/** The editor typed in last, whose text the Unicode panel shows. */
let lastEditor: HTMLElement = textarea;
for (const element of [textarea, editable]) {
  element.addEventListener("input", () => {
    lastEditor = element;
    renderCharacters();
  });
  element.addEventListener("focus", () => {
    lastEditor = element;
    renderCharacters();
  });
}

function editorText(element: HTMLElement): string {
  return element === textarea ? textarea.value : (element.textContent ?? "");
}

// ---------------------------------------------------------------------------------------------
// Settings

const statusLine = h("p", {
  class: "status",
  attrs: { id: "keyboard-status", role: "status", "aria-live": "polite" },
});

function describeState(): string {
  return enabled
    ? `Ethiopic typing is on, with the ${layout.name} layout.`
    : "Ethiopic typing is off: keys type as your system keyboard does.";
}

const toggleState = h("span", { class: "toggle-state", attrs: { "aria-hidden": "true" } });
const toggleButton = h(
  "button",
  {
    class: "toggle",
    attrs: { type: "button", id: "ethiopic-toggle", "aria-pressed": "true" },
    on: { click: () => setEnabled(!enabled) },
  },
  ["Ethiopic typing", toggleState],
);

function setEnabled(next: boolean): void {
  enabled = next;
  for (const keyboard of keyboards) keyboard.toggle(next);
  renderSettings();
}

const layoutSelect = h(
  "select",
  {
    attrs: { id: "layout-select" },
    on: {
      change: () => {
        layout = layouts.find((entry) => entry.id === layoutSelect.value) ?? layout;
        for (const keyboard of keyboards) keyboard.setLayout(layout);
        renderSettings();
        renderLayoutInfo();
        renderConversion();
      },
    },
  },
  layouts.map((entry) => h("option", { text: entry.name, attrs: { value: entry.id } })),
);
layoutSelect.value = layout.id;

const pasteCheckbox = h("input", {
  attrs: { type: "checkbox", id: "convert-paste" },
  on: {
    change: () => {
      convertPaste = pasteCheckbox.checked;
      for (const keyboard of keyboards) keyboard.setConvertPaste(convertPaste);
      renderSettings();
    },
  },
});

const verificationNote = h("p", { class: "note", attrs: { id: "verification-note" } });

function renderSettings(): void {
  toggleButton.setAttribute("aria-pressed", String(enabled));
  toggleState.textContent = enabled ? "On" : "Off";
  pasteCheckbox.checked = convertPaste;
  statusLine.textContent = describeState();
  verificationNote.textContent = isVerifiedLayout(layout)
    ? "Verified against its references."
    : "Not verified yet: see About this layout.";
}

// ---------------------------------------------------------------------------------------------
// Unicode panel

const characterSummary = h("p", { class: "note", attrs: { id: "character-summary" } });
const characterList = h("ol", {
  class: "unicode-list",
  attrs: { id: "character-list", "aria-labelledby": "unicode-heading" },
});
const escapedText = h("code", { attrs: { id: "escaped-text" } });

/** The text as a JavaScript string literal, with everything outside ASCII escaped. */
function escapeText(text: string): string {
  return `"${[...text]
    .map((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      if (character === '"' || character === "\\") return `\\${character}`;
      if (codePoint >= 0x20 && codePoint < 0x7f) return character;
      if (codePoint === 0x0a) return "\\n";
      return codePoint > 0xffff
        ? `\\u{${codePoint.toString(16).toUpperCase()}}`
        : `\\u${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
    })
    .join("")}"`;
}

function renderCharacters(): void {
  const text = editorText(lastEditor);
  const { characters, omitted } = describeText(text);
  const where = lastEditor === textarea ? "text field" : "editable area";
  characterSummary.textContent =
    text === ""
      ? `The ${where} is empty. Type in it to see each character it holds.`
      : `${characters.length + omitted} characters in the ${where}${omitted > 0 ? `; the last ${characters.length} are shown` : ""}.`;
  replace(
    characterList,
    characters.map((info) =>
      h("li", {}, [
        h("span", {
          class: info.named ? "unicode-char unicode-named" : "unicode-char",
          text: info.label,
          attrs: { lang: info.named ? "en" : undefined },
        }),
        h("span", { class: "unicode-code", text: info.codePoint }),
        h("span", { class: "unicode-block", text: info.block }),
      ]),
    ),
  );
  escapedText.textContent = escapeText(text);
}

// ---------------------------------------------------------------------------------------------
// Conversion (mode B)

const convertInput = h("textarea", {
  attrs: {
    id: "convert-input",
    rows: 3,
    lang: "en",
    spellcheck: "false",
    autocapitalize: "off",
    autocomplete: "off",
  },
  on: { input: () => renderConversion() },
});
convertInput.value = "selam:: Tiena ysTlN:: ityoPya, adis abeba::";
const convertOutput = h("output", {
  class: "converted",
  attrs: { id: "convert-output", for: "convert-input", lang: "am" },
});

function renderConversion(): void {
  convertOutput.textContent = convertText(convertInput.value, { layout });
}

// ---------------------------------------------------------------------------------------------
// Chart and layout information

const chartArea = h("div", { class: "chart-area" });
const aboutArea = h("div", { class: "about-layout" });

const ORDER_HEADINGS = ["+e", "+u", "+i", "+a", "+ie", "alone", "+o"];

function scrollingTable(label: string, table: HTMLTableElement): HTMLElement {
  return h(
    "div",
    { class: "table-scroll", attrs: { tabindex: 0, role: "region", "aria-label": label } },
    [table],
  );
}

function consonantTable(chart: AmharicMnemonicChart): HTMLElement {
  const head = h("thead", {}, [
    h("tr", {}, [
      h("th", { text: "Keys", attrs: { scope: "col" } }),
      ...ORDER_HEADINGS.map((text) => h("th", { text, attrs: { scope: "col" } })),
      h("th", { text: "With w (u + vowel)", attrs: { scope: "col" } }),
    ]),
  ]);
  const body = h(
    "tbody",
    {},
    chart.consonants.map((row) =>
      h("tr", {}, [
        h(
          "th",
          { attrs: { scope: "row" } },
          row.keys.flatMap((keys, index) => [index > 0 ? " or " : null, h("kbd", { text: keys })]),
        ),
        ...row.orders.map((letter) => h("td", { text: letter, attrs: { lang: "am" } })),
        h("td", {}, [
          h(
            "div",
            { class: "labialized-list" },
            Object.entries(row.labialized).map(([keys, letter]) =>
              h("span", {}, [
                h("kbd", { text: keys }),
                " ",
                h("span", { text: letter, attrs: { lang: "am" } }),
              ]),
            ),
          ),
        ]),
      ]),
    ),
  );
  return scrollingTable(
    "Consonants",
    h("table", { class: "key-chart" }, [
      h("caption", {
        text: "A consonant key alone types the sixth order; the vowel keys after it choose the others.",
      }),
      head,
      body,
    ]),
  );
}

function pairList(title: string, pairs: readonly (readonly [string, string])[]): HTMLElement {
  return h("div", { class: "pair-group" }, [
    h("h4", { text: title }),
    h(
      "dl",
      { class: "pair-list" },
      pairs.flatMap(([keys, output]) => [
        h("dt", {}, [h("kbd", { text: keys })]),
        h("dd", { text: output, attrs: { lang: "am" } }),
      ]),
    ),
  ]);
}

function renderLayoutInfo(): void {
  const chart = CHARTS[layout.id];
  replace(
    chartArea,
    chart
      ? [
          consonantTable(chart),
          h("div", { class: "pair-groups" }, [
            pairList("Vowels on their own", chart.vowels),
            pairList("Punctuation", chart.punctuation),
            pairList("Numerals", chart.numerals),
          ]),
        ]
      : [h("p", { text: "This layout has no chart." })],
  );
  const verification = layout.verification;
  replace(aboutArea, [
    h("p", { text: layout.description ?? layout.name }),
    h("dl", { class: "height-list" }, [
      h("dt", { text: "Id" }),
      h("dd", {}, [h("code", { text: layout.id })]),
      h("dt", { text: "Languages" }),
      h("dd", { text: layout.languages.join(", ") }),
      h("dt", { text: "Status" }),
      h("dd", {
        attrs: { id: "verification-status" },
        text: isVerifiedLayout(layout) ? "Verified" : "Not verified yet",
      }),
    ]),
    verification?.notes ? h("p", { class: "note", text: verification.notes }) : null,
    verification?.references && verification.references.length > 0
      ? h("div", {}, [
          h("h4", { text: "References" }),
          h(
            "ul",
            { class: "rationale" },
            verification.references.map((reference) =>
              h("li", {}, [
                reference.startsWith("https://")
                  ? externalLink(reference)
                  : h("code", { text: reference }),
              ]),
            ),
          ),
        ])
      : null,
  ]);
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

const BEHAVIOUR = [
  "Each key composes with the text before the caret: s types ስ, and a after it makes ሳ. That works after text that was already there, too.",
  "An apostrophe keeps keys apart: s'a types ስአ, not ሳ.",
  "Backspace deletes a whole syllable, and Ctrl+Z (⌘Z) undoes a keystroke as usual.",
  "Ethiopic system keyboards, input methods and dictation work as they do without the layout: their text is never changed.",
  "Pasted text is kept as it is, unless you switch on converting pasted text.",
  "Android keyboards that compose whole words send no single keystrokes, so the layout can't convert them there; use an Ethiopic system keyboard on Android.",
];

const USAGE = `import { convertText } from "@ethiopic/keyboard";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

// Live typing in a text field or a contenteditable element (mode A).
const keyboard = attachKeyboard(textarea, { layout: "amharic-mnemonic" });
toggleButton.addEventListener("click", () => keyboard.toggle());

// Converting text typed elsewhere (mode B).
convertText("selam", { layout: "amharic-mnemonic" }); // "ሰላም"`;

function mount(): void {
  const sidebar = h(
    "aside",
    { class: "sidebar", attrs: { "aria-labelledby": "settings-heading" } },
    [
      h("h2", { text: "Keyboard", attrs: { id: "settings-heading" } }),
      h("div", { class: "control-group" }, [
        toggleButton,
        field("Layout", layoutSelect),
        verificationNote,
        h("label", { class: "check" }, [pasteCheckbox, "Convert pasted text"]),
      ]),
    ],
  );
  const main = h("main", { attrs: { id: "main", "aria-labelledby": "page-title" } }, [
    h("div", { class: "font-header" }, [
      h("h2", { class: "font-title", text: "Type Ethiopic", attrs: { id: "page-title" } }),
      h("p", {
        class: "font-summary",
        text: "Type with a keyboard layout from @ethiopic/keyboard in a text field or an editable area, and see the Unicode characters it produces.",
      }),
      statusLine,
    ]),
    section("try", "Try it", [
      h("div", { class: "typing-fields" }, [
        field("Text field", textarea),
        h("div", { class: "field" }, [
          h("span", {
            class: "field-label",
            text: "Editable area",
            attrs: { id: "editable-label" },
          }),
          editable,
        ]),
      ]),
      h("p", {
        class: "note",
        attrs: { id: "typing-help" },
        text: "Try selam, ityoPya or Tiena ysTlN. The chart below lists every key.",
      }),
      h(
        "ul",
        { class: "rationale" },
        BEHAVIOUR.map((text) => h("li", { text })),
      ),
    ]),
    section("unicode", "Unicode", [
      characterSummary,
      characterList,
      h("p", { class: "note" }, ["As a JavaScript string: ", escapedText]),
    ]),
    section("convert", "Convert text", [
      h("p", {
        text: "convertText converts text typed elsewhere, as if each character had been typed in turn. The same text always gives the same result.",
      }),
      field("Typed text", convertInput),
      h("p", { class: "converted-line" }, ["Result: ", convertOutput]),
    ]),
    section("chart", "Key chart", [chartArea]),
    section("about", "About this layout", [aboutArea]),
    section("code", "Code", [codeBlock("Usage", USAGE)]),
  ]);
  document.body.append(
    h("a", { class: "skip-link", text: "Skip to the typing area", attrs: { href: "#try" } }),
    siteHeader(
      "keyboard",
      "Ethiopic Keyboard Playground",
      "Keyboard layouts from @ethiopic/keyboard: live typing, conversion and the Unicode it produces.",
    ),
    h("div", { class: "layout" }, [sidebar, main]),
    siteFooter(
      "The Amharic mnemonic layout follows the Geʾez Frontier Foundation's keyboard specification. The playground's code is MIT-licensed.",
    ),
  );
  renderSettings();
  renderCharacters();
  renderConversion();
  renderLayoutInfo();
}

mount();
