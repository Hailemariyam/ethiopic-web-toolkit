import "@fontsource-variable/noto-sans-ethiopic";
import "./styles.css";

import { configure } from "@ethiopic/core";
import { attachKeyboard } from "@ethiopic/keyboard/dom";
import {
  analyzeScripts,
  countGraphemes,
  formatEthiopicNumber,
  splitWords,
} from "@ethiopic/text-utils";
import { createTypography } from "@ethiopic/typography";
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";
import { defineEthiopicElements } from "@ethiopic/web-components";

// Defaults for every keyboard on the page, the custom element's included.
configure({ language: "am", keyboard: { layout: "amharic-mnemonic" } });

// Separate settings for Ethiopic and Latin text, chosen by each element's lang attribute.
adoptTypographyStylesheet(
  createTypography({
    preset: "general-web",
    ethiopic: { family: "Noto Sans Ethiopic Variable" },
  }),
);

defineEthiopicElements();

function byId<Type extends HTMLElement>(id: string): Type {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`#${id} is missing`);
  return element as Type;
}

// Live typing in a textarea, with a switch.
const message = byId<HTMLTextAreaElement>("message");
const toggle = byId<HTMLButtonElement>("typing");
const keyboard = attachKeyboard(message);
toggle.addEventListener("click", () => {
  toggle.setAttribute("aria-pressed", String(keyboard.toggle()));
});

// Converted keystrokes fire ordinary input events.
message.addEventListener("input", () => {
  const text = message.value;
  const scripts = analyzeScripts(text);
  byId("word-count").textContent = String(splitWords(text).length);
  byId("character-count").textContent = String(countGraphemes(text));
  byId("script").textContent = text === "" ? "–" : (scripts.dominant ?? "mixed");
});

// Ethiopic numerals have no zero, no fractions and no negative numbers.
const number = byId<HTMLInputElement>("number");
const numerals = byId<HTMLOutputElement>("numerals");
function showNumerals(): void {
  const value = Number(number.value);
  numerals.textContent =
    Number.isSafeInteger(value) && value > 0
      ? formatEthiopicNumber(value)
      : "Enter a whole number from 1 up.";
}
number.addEventListener("input", showNumerals);
showNumerals();
