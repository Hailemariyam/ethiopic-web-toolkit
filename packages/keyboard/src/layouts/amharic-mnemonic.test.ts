import { isVerifiedLayout, validateKeyboardLayout } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { convertText } from "../convert.js";
import { createRuleLayout } from "../rules/layout.js";
import {
  HELP_EXAMPLES,
  HELP_NUMERALS,
  HELP_PUNCTUATION,
  HELP_TABLE,
  HELP_VOWELS,
  SOURCE_RULES,
  TABLE_SUFFIXES,
} from "../test-support/amharic-mnemonic-fixtures.js";
import { AMHARIC_MNEMONIC, AMHARIC_MNEMONIC_CHART } from "./amharic-mnemonic.js";

const layout = createRuleLayout(AMHARIC_MNEMONIC);
const type = (keys: string) => convertText(keys, { layout });

function tableFixtures(): [keys: string, text: string][] {
  const fixtures: [string, string][] = [];
  for (const row of HELP_TABLE) {
    const letters = [...(row.at(-1) ?? "")];
    for (const key of row.slice(0, -1)) {
      TABLE_SUFFIXES.forEach((suffix, index) => {
        const letter = letters[index];
        if (letter === undefined || letter === "·") return;
        fixtures.push([key + suffix, letter]);
        if (suffix) fixtures.push([key + suffix.toUpperCase(), letter]);
      });
    }
  }
  return fixtures;
}

describe("Amharic mnemonic layout: the reference keyboard's documentation", () => {
  it.each(HELP_EXAMPLES)("types %j as %j (worked example)", (keys, text) => {
    expect(type(keys)).toBe(text);
  });

  it("types every cell of the typing table, with vowels in either case", () => {
    const fixtures = tableFixtures();
    expect(fixtures.length).toBeGreaterThan(650);
    const wrong = fixtures.filter(([keys, text]) => type(keys) !== text);
    expect(wrong).toEqual([]);
  });

  it.each([...HELP_VOWELS, ...HELP_PUNCTUATION, ...HELP_NUMERALS])(
    "types %j as %j",
    (keys, text) => {
      expect(type(keys)).toBe(text);
    },
  );
});

describe("Amharic mnemonic layout: rules read from the reference keyboard's source", () => {
  it.each(SOURCE_RULES)("types %j as %j (%s)", (keys, text) => {
    expect(type(keys)).toBe(text);
  });

  it("types repeated keys, consecutive syllables and empty input", () => {
    expect(type("")).toBe("");
    expect(type("sssss")).toBe("ሥሥስ");
    expect(type("lelelele")).toBe("ለለለለ");
    expect(type("ityoPya")).toBe("ኢትዮጵያ");
    expect(type("adis abeba")).toBe("አዲስ አበባ");
  });

  it("keeps characters it has no rule for", () => {
    expect(type("1 2 3. ?!")).toBe("1 2 3. ?!");
    expect(type("selam\nselam")).toBe("ሰላም\nሰላም");
  });
});

describe("Amharic mnemonic layout: definition", () => {
  it("is a valid, frozen, verified layout for Amharic", () => {
    expect(validateKeyboardLayout(layout)).toEqual([]);
    expect(layout.id).toBe("amharic-mnemonic");
    expect(layout.languages).toEqual(["am"]);
    expect(isVerifiedLayout(layout)).toBe(true);
    expect(AMHARIC_MNEMONIC.verification?.references?.[0]).toBe(
      "standards/keyboard-layouts/amharic-mnemonic.md",
    );
    expect(Object.isFrozen(AMHARIC_MNEMONIC.rules[0])).toBe(true);
  });

  it("only outputs Ethiopic, the keyboard's own punctuation and the keys' characters", () => {
    const allowed = /^[\p{Script=Ethiopic}\d:;,<>_'«»‹›#]*$/u;
    for (const rule of AMHARIC_MNEMONIC.rules) expect(rule.output).toMatch(allowed);
  });

  it("describes every key in its chart exactly as it types", () => {
    for (const row of AMHARIC_MNEMONIC_CHART.consonants) {
      for (const key of row.keys) {
        const typed = ["e", "u", "i", "a", "ie", "", "o"].map((suffix) => type(key + suffix));
        expect(typed).toEqual(row.orders);
        for (const [suffix, letter] of Object.entries(row.labialized)) {
          expect(type(key + suffix)).toBe(letter);
        }
      }
    }
    for (const [keys, text] of [
      ...AMHARIC_MNEMONIC_CHART.vowels,
      ...AMHARIC_MNEMONIC_CHART.punctuation,
      ...AMHARIC_MNEMONIC_CHART.numerals,
    ]) {
      expect(type(keys)).toBe(text);
    }
    expect(AMHARIC_MNEMONIC_CHART.consonants).toHaveLength(32);
  });
});
