import type { KeyboardLayout } from "@ethiopic/core";
import { createLayoutRegistry, EthiopicError, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { convertText } from "./convert.js";
import { getBuiltInLayouts, getKeyboardLayouts, resolveLayout } from "./layouts/registry.js";
import { createRuleLayout } from "./rules/layout.js";
import { typeKeys } from "./typing.js";

const tiny = createRuleLayout({
  id: "tiny-typing",
  name: "Tiny",
  languages: ["am"],
  rules: [
    { key: "s", output: "ስ" },
    { before: "ስ", key: "a", output: "ሳ" },
    { before: "ሀ", key: "h", output: "ሀሀ" },
  ],
});

describe("typeKeys", () => {
  it("returns the net edit of a run of keys on the text before the caret", () => {
    expect(typeKeys(tiny, "ሰላም ", "sa")).toEqual({
      handled: true,
      deleteBefore: 0,
      insert: "ሳ",
      state: {},
    });
    expect(typeKeys(tiny, "ሰላም ስ", "a")).toMatchObject({ deleteBefore: 1, insert: "ሳ" });
    // The shared start of a rule's before and output is kept, not deleted and retyped.
    expect(typeKeys(tiny, "ሀ", "hh")).toMatchObject({ deleteBefore: 0, insert: "ሀሀ" });
  });

  it("reports keys the layout left alone", () => {
    expect(typeKeys(tiny, "", "xy")).toEqual({
      handled: false,
      deleteBefore: 0,
      insert: "xy",
      state: {},
    });
  });

  it("rejects impossible edits from a faulty layout", () => {
    const faulty: KeyboardLayout = {
      id: "faulty",
      name: "Faulty",
      languages: ["am"],
      process: () => ({ handled: true, deleteBefore: 5, insert: "", state: {} }),
    };
    expect(() => typeKeys(faulty, "ab", "c")).toThrow(EthiopicError);
    expect(() => typeKeys(faulty, "ab", "c")).toThrow(/delete 5 of 2 characters/);
    const fractional: KeyboardLayout = {
      ...faulty,
      process: () => ({ handled: true, deleteBefore: 0.5, insert: "", state: {} }),
    };
    expect(() => typeKeys(fractional, "ab", "c")).toThrow(EthiopicError);
  });
});

describe("convertText and the layout registry", () => {
  it("converts with a layout given by id or as an object", () => {
    expect(convertText("selam", { layout: "amharic-mnemonic" })).toBe("ሰላም");
    expect(convertText("sa s", { layout: tiny })).toBe("ሳ ስ");
  });

  it("looks ids up in the registry given", () => {
    const registry = createLayoutRegistry({ layouts: [tiny] });
    expect(convertText("sa", { layout: "tiny-typing", registry })).toBe("ሳ");
    expect(() => convertText("sa", { layout: "amharic-mnemonic", registry })).toThrow(
      expect.objectContaining({ code: "UNKNOWN_ID" }),
    );
  });

  it("registers the built-in layouts in the shared registry once", () => {
    const registry = getKeyboardLayouts();
    expect(registry.get("amharic-mnemonic")).toBe(getBuiltInLayouts()[0]);
    expect(getKeyboardLayouts()).toBe(registry);
    expect(registry.list().filter((layout) => layout.id === "amharic-mnemonic")).toHaveLength(1);
  });

  it("validates layout objects", () => {
    expect(resolveLayout(tiny)).toBe(tiny);
    expect(() => resolveLayout({ ...tiny, id: "" } as KeyboardLayout)).toThrow(ValidationError);
  });
});
