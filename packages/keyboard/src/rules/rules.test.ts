import type { KeyboardResult } from "@ethiopic/core";
import { INITIAL_KEYBOARD_STATE, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { typeKeys } from "../typing.js";
import { createRuleLayout } from "./layout.js";
import type { RuleLayoutDefinition } from "./types.js";
import { MAX_RULE_TEXT, MAX_RULES, validateRuleLayout } from "./validate.js";

const tiny: RuleLayoutDefinition = {
  id: "tiny",
  name: "Tiny",
  languages: ["am"],
  rules: [
    { key: "s", output: "ስ" },
    { before: "ስ", key: "a", output: "ሳ" },
    { before: "ስ", key: "s", output: "ሥ" },
    { before: "ስ", key: "'", output: "ስ", stop: true },
    { before: "#", key: "1", output: "፩" },
    { before: "፩", key: "0", output: "፲" },
    { before: "x፩", key: "0", output: "long" },
    { before: "z", key: "z", output: "" },
  ],
};
const noModifiers = { shift: false, alt: false, ctrl: false, meta: false };

describe("createRuleLayout", () => {
  const layout = createRuleLayout(tiny);
  const type = (keys: string, before = "") => {
    const edit = typeKeys(layout, before, keys);
    return [...before].slice(0, [...before].length - edit.deleteBefore).join("") + edit.insert;
  };

  it("replaces the text before the caret, longest rule first", () => {
    expect(type("sa")).toBe("ሳ");
    expect(type("ss")).toBe("ሥ");
    expect(type("#10")).toBe("፲");
    expect(type("0", "x፩")).toBe("long");
    expect(type("z", "z")).toBe("");
    expect(type("a", "ስ")).toBe("ሳ");
  });

  it("passes keys without a rule through, and treats shortcuts and named keys as typing nothing", () => {
    const pass = layout.process({ key: "q", modifiers: noModifiers }, { before: "", state: {} });
    expect(pass).toEqual({ handled: false, state: INITIAL_KEYBOARD_STATE });
    const ctrl = layout.process(
      { key: "s", modifiers: { ...noModifiers, ctrl: true } },
      { before: "", state: { stops: [0] } },
    );
    expect(ctrl).toEqual({ handled: false, state: INITIAL_KEYBOARD_STATE });
    const enter = layout.process(
      { key: "Enter", modifiers: noModifiers },
      { before: "", state: {} },
    );
    expect(enter.handled).toBe(false);
  });

  it("stops composition where a rule says so, until the caret moves", () => {
    const stopped = layout.process(
      { key: "'", modifiers: noModifiers },
      { before: "ስ", state: {} },
    );
    expect(stopped).toEqual({ handled: true, deleteBefore: 0, insert: "", state: { stops: [0] } });
    expect(type("s'a")).toBe("ስa");
    expect(type("s's")).toBe("ስስ");
    // A stop moves away from the caret as text is typed, and stops blocking once passed.
    expect(type("s'qs")).toBe("ስqስ");
    expect(type("s'sa")).toBe("ስሳ");
    // With the stop forgotten (the caret moved), the text composes again.
    expect(type("a", "ስ")).toBe("ሳ");
  });

  it("forgets stops that have left the context", () => {
    let state = layout.process(
      { key: "'", modifiers: noModifiers },
      { before: "ስ", state: {} },
    ).state;
    for (let index = 0; index < 40; index += 1) {
      state = layout.process({ key: "q", modifiers: noModifiers }, { before: "", state }).state;
    }
    expect(state).toBe(INITIAL_KEYBOARD_STATE);
  });

  it("ignores state it doesn't recognise", () => {
    const result: KeyboardResult = layout.process(
      { key: "a", modifiers: noModifiers },
      { before: "ስ", state: { stops: "nonsense" } },
    );
    expect(result).toMatchObject({ handled: true, insert: "ሳ" });
  });

  it("is frozen and exposes its rules with defaults filled in", () => {
    expect(Object.isFrozen(layout)).toBe(true);
    expect(Object.isFrozen(layout.languages)).toBe(true);
    expect(layout.rules[0]).toEqual({ before: "", key: "s", output: "ስ", stop: false });
    expect(layout).not.toHaveProperty("description");
    const described = createRuleLayout({
      ...tiny,
      description: "A test",
      verification: { status: "unverified", references: ["x"] },
    });
    expect(described.description).toBe("A test");
    expect(Object.isFrozen(described.verification?.references)).toBe(true);
    const bare = createRuleLayout({ ...tiny, verification: { status: "unverified" } });
    expect(bare.verification).toEqual({ status: "unverified" });
  });

  it("rejects invalid definitions with every problem listed", () => {
    expect(() => createRuleLayout({ ...tiny, rules: [] })).toThrow(ValidationError);
    expect(() => createRuleLayout({ ...tiny, id: "Bad Id" })).toThrow(/Keyboard layout "Bad Id"/);
  });
});

describe("validateRuleLayout", () => {
  const paths = (value: unknown) => validateRuleLayout(value).map((issue) => issue.path);

  it("accepts a valid definition", () => {
    expect(validateRuleLayout(tiny)).toEqual([]);
  });

  it("checks the layout fields and unknown keys", () => {
    expect(validateRuleLayout(null)).toEqual([
      { path: "", message: "must be an object, got null" },
    ]);
    expect(paths({ ...tiny, id: "X Y", languages: [], extra: 1 })).toEqual([
      "extra",
      "id",
      "languages",
    ]);
  });

  it("checks the rules", () => {
    expect(paths({ ...tiny, rules: "x" })).toEqual(["rules"]);
    expect(
      paths({ ...tiny, rules: Array.from({ length: MAX_RULES + 1 }, () => tiny.rules[0]) }),
    ).toEqual(["rules"]);
    const long = "ሀ".repeat(MAX_RULE_TEXT + 1);
    expect(
      paths({
        ...tiny,
        rules: [
          null,
          { key: "ab", output: "x" },
          { key: "\u0007", output: "x" },
          { key: 1, output: "x" },
          { key: "a", output: 1 },
          { key: "b", output: long },
          { key: "c", before: "\ud800", output: "x" },
          { key: "d", output: "x", stop: "yes", other: true },
          { key: "e", output: "\n" },
        ],
      }),
    ).toEqual([
      "rules[0]",
      "rules[1].key",
      "rules[2].key",
      "rules[3].key",
      "rules[4].output",
      "rules[5].output",
      "rules[6].before",
      "rules[7].other",
      "rules[7].stop",
      "rules[8].output",
    ]);
  });

  it("reports a repeated before and key once, at the repeat", () => {
    const issues = validateRuleLayout({
      ...tiny,
      rules: [
        { key: "s", output: "ስ" },
        { before: "", key: "s", output: "ሥ" },
        { before: "ስ", key: "a", output: "ሳ" },
        { before: "ስ", key: "a", output: "ሳ" },
      ],
    });
    expect(issues).toEqual([
      {
        path: "rules[1]",
        message: "has the same before and key as rules[0]; give each combination once",
      },
      {
        path: "rules[3]",
        message: "has the same before and key as rules[2]; give each combination once",
      },
    ]);
  });
});
