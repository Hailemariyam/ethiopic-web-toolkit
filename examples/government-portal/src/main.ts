import "@fontsource-variable/noto-sans-ethiopic";
import "./styles.css";

import { configure } from "@ethiopic/core";
import {
  formatEthiopicNumber,
  isEthiopic,
  normalizeEthiopic,
  validateEthiopicText,
} from "@ethiopic/text-utils";
import { createTypography } from "@ethiopic/typography";
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";
import { defineEthiopicElements } from "@ethiopic/web-components";

configure({ language: "am", keyboard: { layout: "amharic-mnemonic" } });

// Larger text, generous line height and upright Ethiopic emphasis, for readers of every age.
adoptTypographyStylesheet(
  createTypography({
    preset: "government-documents",
    ethiopic: { family: "Noto Sans Ethiopic Variable" },
  }),
);

defineEthiopicElements();

function byId<Type extends HTMLElement>(id: string): Type {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`#${id} is missing`);
  return element as Type;
}

/** A message in both languages. Rendered with textContent only: no HTML is ever parsed. */
interface Message {
  readonly am: string;
  readonly en: string;
}

function bilingual(parent: HTMLElement, message: Message): void {
  const amharic = document.createElement("span");
  amharic.lang = "am";
  amharic.textContent = message.am;
  const english = document.createElement("span");
  english.lang = "en";
  english.className = "translation";
  english.textContent = message.en;
  parent.replaceChildren(amharic, " ", english);
}

const REQUIRED: Message = { am: "ይህ መረጃ ያስፈልጋል።", en: "Enter this information." };
const ETHIOPIC_ONLY: Message = { am: "በግዕዝ ፊደል ይጻፉ።", en: "Write this in Ethiopic script." };
const LATIN_ONLY: Message = { am: "በላቲን ፊደል ይጻፉ።", en: "Write this in Latin letters." };
const PHONE: Message = {
  am: "ትክክለኛ ስልክ ቁጥር ያስገቡ።",
  en: "Enter a phone number of 7 to 15 digits, which may start with +.",
};

const FIRST_YEAR = 1900;
const LAST_YEAR = new Date().getFullYear();

// Letters of the Latin script, plus spaces, hyphens, apostrophes and accents.
const LATIN_NAME = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+$/u;
const HAS_LATIN_LETTER = /\p{Script=Latin}/u;
const PHONE_NUMBER = /^\+?[0-9]{7,15}$/;

type Check = (value: string) => Message | undefined;

/** Ethiopic text: required, in Ethiopic script, and free of characters that can't be stored. */
function ethiopicText(value: string): Message | undefined {
  if (value === "") return REQUIRED;
  // Text typed with the toolkit's keyboard is clean; pasted text may not be.
  const problem = validateEthiopicText(value).find((issue) => issue.severity !== "info");
  if (problem !== undefined) return { am: "ይህ ጽሑፍ ችግር አለበት።", en: problem.message };
  return isEthiopic(value) ? undefined : ETHIOPIC_ONLY;
}

const CHECKS: Readonly<Record<string, Check>> = {
  "given-name": ethiopicText,
  "father-name": ethiopicText,
  "grandfather-name": ethiopicText,
  address: ethiopicText,
  "latin-name": (value) => {
    if (value === "") return REQUIRED;
    return LATIN_NAME.test(value) && HAS_LATIN_LETTER.test(value) ? undefined : LATIN_ONLY;
  },
  "birth-year": (value) => {
    if (value === "") return REQUIRED;
    const year = Number(value);
    return /^[0-9]{4}$/.test(value) && year >= FIRST_YEAR && year <= LAST_YEAR
      ? undefined
      : {
          am: "ትክክለኛ ዓመት ያስገቡ።",
          en: `Enter a year from ${FIRST_YEAR} to ${LAST_YEAR}, such as 1990.`,
        };
  },
  phone: (value) =>
    value === "" || PHONE_NUMBER.test(value.replace(/[\s-]/g, "")) ? undefined : PHONE,
};

const form = byId<HTMLFormElement>("application");
const summary = byId<HTMLDivElement>("error-summary");
const errorList = byId<HTMLUListElement>("error-list");
const review = byId<HTMLElement>("review");
const reviewList = byId<HTMLDListElement>("review-list");

function fieldOf(id: string): HTMLInputElement | HTMLTextAreaElement {
  return byId<HTMLInputElement | HTMLTextAreaElement>(id);
}

/** Copies of a field's label, one span per language, so each keeps its lang attribute. */
function labelContents(id: string): (Node | string)[] {
  const contents: (Node | string)[] = [];
  for (const span of document.querySelectorAll(`label[for="${id}"] > span`)) {
    if (contents.length > 0) contents.push(" ");
    contents.push(span.cloneNode(true));
  }
  return contents;
}

/** Shows or clears a field's error, and keeps aria-invalid and aria-describedby in step. */
function showError(id: string, message: Message | undefined): void {
  const field = fieldOf(id);
  const error = byId<HTMLParagraphElement>(`${id}-error`);
  const described = (field.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((token) => token !== "" && token !== error.id);
  if (message === undefined) {
    error.hidden = true;
    error.replaceChildren();
    field.removeAttribute("aria-invalid");
  } else {
    bilingual(error, message);
    error.hidden = false;
    field.setAttribute("aria-invalid", "true");
    described.push(error.id);
  }
  if (described.length === 0) field.removeAttribute("aria-describedby");
  else field.setAttribute("aria-describedby", described.join(" "));
}

/** The form's values, trimmed and in Unicode normal form C. */
function values(): Map<string, string> {
  const result = new Map<string, string>();
  for (const id of Object.keys(CHECKS)) {
    result.set(id, normalizeEthiopic(fieldOf(id).value.trim()));
  }
  return result;
}

function showSummary(errors: readonly [string, Message][]): void {
  errorList.replaceChildren(
    ...errors.map(([id, message]) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${id}`;
      bilingual(link, message);
      link.prepend(...labelContents(id), ": ");
      item.append(link);
      return item;
    }),
  );
  summary.hidden = false;
  summary.focus();
}

// Following a link moves focus to the field, and shows its label above it.
errorList.addEventListener("click", (event) => {
  const link = (event.target as Element).closest("a");
  if (link === null) return;
  event.preventDefault();
  const id = link.hash.slice(1);
  document.querySelector(`label[for="${id}"]`)?.scrollIntoView({ block: "start" });
  fieldOf(id).focus({ preventScroll: true });
});

function showReview(answers: Map<string, string>): void {
  const rows: [string, string, string | undefined][] = [
    ["given-name", answers.get("given-name") ?? "", "am"],
    ["father-name", answers.get("father-name") ?? "", "am"],
    ["grandfather-name", answers.get("grandfather-name") ?? "", "am"],
    // Two wordspaces typed for a full stop become one ETHIOPIC FULL STOP.
    ["address", normalizeEthiopic(answers.get("address") ?? "", { repairFullStops: true }), "am"],
    ["latin-name", answers.get("latin-name") ?? "", "en"],
    [
      "birth-year",
      `${answers.get("birth-year") ?? ""} (${formatEthiopicNumber(Number(answers.get("birth-year")))})`,
      undefined,
    ],
    ["phone", answers.get("phone") || "–", undefined],
  ];
  reviewList.replaceChildren(
    ...rows.flatMap(([id, value, lang]) => {
      const term = document.createElement("dt");
      term.append(...labelContents(id));
      const detail = document.createElement("dd");
      detail.textContent = value;
      if (lang !== undefined) detail.lang = lang;
      return [term, detail];
    }),
  );
  review.hidden = false;
  review.focus();
}

form.addEventListener("submit", (event) => {
  // Nothing is sent anywhere: the page's Content-Security-Policy also has form-action 'none'.
  event.preventDefault();
  const answers = values();
  const errors: [string, Message][] = [];
  for (const [id, check] of Object.entries(CHECKS)) {
    const message = check(answers.get(id) ?? "");
    showError(id, message);
    if (message !== undefined) errors.push([id, message]);
  }
  if (errors.length > 0) {
    review.hidden = true;
    showSummary(errors);
  } else {
    summary.hidden = true;
    showReview(answers);
  }
});

// The year in Ethiopic numerals, as the reader types it.
const birthYear = fieldOf("birth-year");
const numerals = byId<HTMLOutputElement>("birth-year-numerals");
function showNumerals(): void {
  const value = birthYear.value.trim();
  numerals.textContent = /^[1-9][0-9]{0,5}$/.test(value)
    ? formatEthiopicNumber(Number(value))
    : "–";
}
birthYear.addEventListener("input", showNumerals);
showNumerals();

// One switch for every keyboard in the form.
const typing = byId<HTMLButtonElement>("typing");
typing.addEventListener("click", () => {
  const enabled = typing.getAttribute("aria-pressed") !== "true";
  for (const element of form.querySelectorAll("ethiopic-keyboard")) element.enabled = enabled;
  typing.setAttribute("aria-pressed", String(enabled));
});
