import { describe, expect, it, vi } from "vitest";
import { EthiopicError, ValidationError } from "./errors.js";
import type { KeyboardInput, KeyboardLayout, KeyboardResult, KeyboardState } from "./keyboard.js";
import {
  createLayoutRegistry,
  getLayoutRegistry,
  INITIAL_KEYBOARD_STATE,
  isVerifiedLayout,
  KEYBOARD_CONTEXT_LENGTH,
  validateKeyboardLayout,
} from "./keyboard.js";
import { toCodePoints } from "./unicode/code-points.js";

/**
 * A two-key test layout that exercises the composition contract: `s` gives ስ (U+1235), and a
 * following `a` or `e` replaces the ስ before the caret with ሳ (U+1233) or ሰ (U+1230). An
 * apostrophe after ስ stops the composition, which the layout records in its state. It is not a
 * real layout.
 */
const testLayout: KeyboardLayout = {
  id: "test-phonetic",
  name: "Test phonetic",
  languages: ["am"],
  process(input, { before, state }): KeyboardResult {
    if (input.key === "s") return { handled: true, deleteBefore: 0, insert: "ስ", state: {} };
    if (input.key === "'" && before.endsWith("ስ")) {
      return { handled: true, deleteBefore: 0, insert: "", state: { stopped: true } };
    }
    const vowel = { a: "ሳ", e: "ሰ" }[input.key];
    if (vowel && before.endsWith("ስ") && state.stopped !== true) {
      return { handled: true, deleteBefore: 1, insert: vowel, state: {} };
    }
    return { handled: false, state: {} };
  },
};

const noModifiers = { shift: false, alt: false, ctrl: false, meta: false };

/** Applies a layout to typed keys the way the keyboard engine does, with the caret at the end. */
function type(layout: KeyboardLayout, keys: string, initial = ""): string {
  let text = toCodePoints(initial);
  let state: KeyboardState = INITIAL_KEYBOARD_STATE;
  for (const key of keys) {
    const input: KeyboardInput = { key, modifiers: noModifiers };
    const before = String.fromCodePoint(...text.slice(-KEYBOARD_CONTEXT_LENGTH));
    const result = layout.process(input, { before, state });
    state = result.state;
    if (result.handled) {
      text = text.slice(0, text.length - result.deleteBefore).concat(toCodePoints(result.insert));
    } else {
      text = text.concat(toCodePoints(key));
    }
  }
  return String.fromCodePoint(...text);
}

describe("KeyboardLayout contract", () => {
  it("composes syllables through deleteBefore and insert, deterministically", () => {
    expect(type(testLayout, "s")).toBe("ስ");
    expect(type(testLayout, "sa")).toBe("ሳ");
    expect(type(testLayout, "sesa s")).toBe("ሰሳ ስ");
    expect(type(testLayout, "sa")).toBe(type(testLayout, "sa"));
  });

  it("composes with text that was already there, and keeps layout state between keys", () => {
    expect(type(testLayout, "a", "ሰላም ስ")).toBe("ሰላም ሳ");
    expect(type(testLayout, "s'a")).toBe("ስa");
  });

  it("starts from a frozen empty state, with a bounded context", () => {
    expect(INITIAL_KEYBOARD_STATE).toEqual({});
    expect(Object.isFrozen(INITIAL_KEYBOARD_STATE)).toBe(true);
    expect(KEYBOARD_CONTEXT_LENGTH).toBe(32);
  });
});

describe("validateKeyboardLayout", () => {
  it("accepts a valid layout, including class instances", () => {
    expect(validateKeyboardLayout(testLayout)).toEqual([]);
    class ClassLayout implements KeyboardLayout {
      readonly id = "class-layout";
      readonly name = "Class layout";
      readonly languages = ["ti", "am-ET"];
      process(): KeyboardResult {
        return { handled: false, state: INITIAL_KEYBOARD_STATE };
      }
    }
    expect(validateKeyboardLayout(new ClassLayout())).toEqual([]);
  });

  it("reports every problem with its path", () => {
    const issues = validateKeyboardLayout({
      id: "Power Geez",
      name: " ",
      languages: ["am", "AM-et", 4],
      description: 3,
      process: "nope",
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "id",
      "name",
      "languages[1]",
      "languages[2]",
      "description",
      "process",
    ]);
    expect(validateKeyboardLayout({ ...testLayout, languages: [] })[0]?.path).toBe("languages");
    expect(validateKeyboardLayout(null)).toEqual([
      { path: "", message: "must be an object, got null" },
    ]);
  });

  it("checks verification metadata", () => {
    const paths = (verification: unknown) =>
      validateKeyboardLayout({ ...testLayout, verification }).map((issue) => issue.path);
    expect(paths({ status: "unverified" })).toEqual([]);
    expect(paths({ status: "verified", references: ["https://example.org/spec"] })).toEqual([]);
    expect(paths({ status: "verified" })).toEqual(["verification.references"]);
    expect(paths({ status: "done", references: "x", notes: 1 })).toEqual([
      "verification.status",
      "verification.references",
      "verification.notes",
    ]);
    expect(paths({ status: "unverified", references: ["ok", ""] })).toEqual([
      "verification.references[1]",
    ]);
    expect(paths("verified")).toEqual(["verification"]);
  });

  it("tells verified layouts apart", () => {
    expect(isVerifiedLayout(testLayout)).toBe(false);
    expect(
      isVerifiedLayout({ ...testLayout, verification: { status: "verified", references: ["x"] } }),
    ).toBe(true);
  });
});

describe("layout registry", () => {
  it("registers, looks up and lists layouts", () => {
    const registry = createLayoutRegistry({ layouts: [testLayout] });
    expect(registry.kind).toBe("keyboard layout");
    expect(registry.get("test-phonetic")).toBe(testLayout);
    expect(registry.list()).toEqual([testLayout]);
  });

  it("rejects invalid custom layouts with a ValidationError naming the layout", () => {
    const registry = createLayoutRegistry();
    const broken = { ...testLayout, id: "broken", process: undefined } as unknown as KeyboardLayout;
    expect(() => registry.register(broken)).toThrow(ValidationError);
    expect(() => registry.register(broken)).toThrow(
      'Keyboard layout "broken" is invalid:\n  - process: must be a function',
    );
    expect(registry.size).toBe(0);
  });

  it("explains unknown ids", () => {
    const registry = createLayoutRegistry();
    expect(() => registry.getOrThrow("power-geez")).toThrow(
      'Unknown keyboard layout "power-geez". No keyboard layout is registered.',
    );
    registry.register(testLayout);
    try {
      registry.getOrThrow("power-geez");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(EthiopicError);
      expect((error as EthiopicError).code).toBe("UNKNOWN_ID");
      expect((error as Error).message).toContain('Registered: "test-phonetic".');
    }
  });

  it("forwards listener errors to onListenerError", () => {
    const onListenerError = vi.fn();
    const registry = createLayoutRegistry({ onListenerError });
    registry.on("register", () => {
      throw new Error("listener");
    });
    registry.register(testLayout);
    expect(onListenerError).toHaveBeenCalledOnce();
    expect(registry.has("test-phonetic")).toBe(true);
  });

  it("shares one default registry", () => {
    expect(getLayoutRegistry()).toBe(getLayoutRegistry());
  });
});
