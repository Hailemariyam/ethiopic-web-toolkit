import type { KeyboardLayout } from "@ethiopic/core";
import {
  configure,
  createLayoutRegistry,
  EthiopicError,
  getGlobalConfig,
  ValidationError,
} from "@ethiopic/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRuleLayout } from "../rules/layout.js";
import type { FakeEvent, FakeText } from "../test-support/fake-dom.js";
import {
  asElement,
  FakeChildElement,
  FakeDocument,
  FakeEditable,
  FakeField,
} from "../test-support/fake-dom.js";
import type { KeyboardSettings } from "./attach.js";
import { attachKeyboard } from "./attach.js";

const layout = createRuleLayout({
  id: "adapter-test",
  name: "Adapter test",
  languages: ["am"],
  rules: [
    { key: "s", output: "ስ" },
    { before: "ስ", key: "a", output: "ሳ" },
    { before: "ስ", key: "'", output: "ስ", stop: true },
    { before: "𞟠", key: "a", output: "ሀ" },
    { before: "x", key: "x", output: "" },
  ],
});
const other = createRuleLayout({
  id: "adapter-other",
  name: "Other",
  languages: ["am"],
  rules: [{ key: "s", output: "ሰ" }],
});
const registry = createLayoutRegistry({ layouts: [layout, other] });

let document: FakeDocument;
beforeEach(() => {
  document = new FakeDocument();
});
afterEach(() => {
  getGlobalConfig().reset();
});

function field(value = "", start?: number, end?: number): FakeField {
  return new FakeField(document).set(value, start, end);
}

describe("attachKeyboard on a text field", () => {
  it("converts keystrokes as they are typed, with the browser's editing command", () => {
    const textarea = field();
    attachKeyboard(asElement(textarea), { layout });
    textarea.typeText("sa s");
    expect(textarea.value).toBe("ሳ ስ");
    expect(textarea.selectionStart).toBe(3);
    expect(document.commands).toEqual(["insertText", "insertText", "insertText"]);
    // Every change, converted or not, is reported as typing.
    expect(textarea.inputEvents().map((event) => event.data)).toEqual(["ስ", "ሳ", " ", "ስ"]);
  });

  it("composes with the text before the caret, wherever the caret is", () => {
    const textarea = field("ሰላም ስ", 5);
    attachKeyboard(asElement(textarea), { layout });
    textarea.key("a");
    expect(textarea.value).toBe("ሰላም ሳ");
    textarea.set("ስ ሰላም", 1);
    textarea.key("a");
    expect(textarea.value).toBe("ሳ ሰላም");
    expect(textarea.selectionStart).toBe(1);
  });

  it("replaces a selection, composing with the text before it", () => {
    const textarea = field("ስxyz", 1, 3);
    attachKeyboard(asElement(textarea), { layout });
    textarea.key("a");
    expect(textarea.value).toBe("ሳz");
    // A rule that removes text, and one that adds nothing with a selection, delete.
    textarea.set("ax", 2);
    textarea.key("x");
    expect(textarea.value).toBe("a");
    textarea.set("ስab", 1, 2);
    textarea.key("'");
    expect(textarea.value).toBe("ስb");
    expect(document.commands).toEqual(["insertText", "delete", "delete"]);
  });

  it("counts characters outside the Basic Multilingual Plane as one", () => {
    const textarea = field("a𞟠");
    attachKeyboard(asElement(textarea), { layout });
    textarea.key("a");
    expect(textarea.value).toBe("aሀ");
  });

  it("reads only the end of a long text, without splitting a character", () => {
    const seen: string[] = [];
    const spy: KeyboardLayout = {
      id: "spy",
      name: "Spy",
      languages: ["am"],
      process: (_input, context) => {
        seen.push(context.before);
        return { handled: false, state: context.state };
      },
    };
    const textarea = field("𞟠".repeat(40));
    attachKeyboard(asElement(textarea), { layout: spy });
    textarea.key("a");
    expect(seen).toEqual(["𞟠".repeat(32)]);
  });

  it("keeps a stop while the caret stays put, and forgets it when the caret moves", () => {
    const textarea = field();
    const keyboard = attachKeyboard(asElement(textarea), { layout });
    textarea.typeText("s'a");
    expect(textarea.value).toBe("ስa");
    // A stop consumes the key and changes nothing.
    expect(textarea.inputEvents()).toHaveLength(2);

    textarea.set("");
    textarea.typeText("s'");
    textarea.setSelectionRange(0, 0);
    textarea.key("s");
    textarea.setSelectionRange(2, 2);
    textarea.key("a");
    expect(textarea.value).toBe("ስሳ");

    textarea.set("");
    textarea.typeText("s'");
    keyboard.reset();
    textarea.key("a");
    expect(textarea.value).toBe("ሳ");
  });

  it("leaves keys without a rule, and text that isn't one keystroke, to the browser", () => {
    const textarea = field();
    attachKeyboard(asElement(textarea), { layout });
    textarea.typeText("q ሰላም");
    textarea.key("sa");
    textarea.key("👍🏽");
    expect(textarea.value).toBe("q ሰላምsa👍🏽");
    expect(document.commands).toEqual([]);
  });

  it("leaves input method composition alone and starts afresh after it", async () => {
    const textarea = field("ስ");
    attachKeyboard(asElement(textarea), { layout });
    textarea.compose("s");
    expect(textarea.value).toBe("ስs");
    // The user's next keystroke comes in a later task.
    await new Promise((resolve) => setTimeout(resolve, 0));
    textarea.typeText("sa");
    expect(textarea.value).toBe("ስsሳ");
  });

  it("leaves a composition alone when Safari reports its last keystroke after it ends", async () => {
    const textarea = field("ስ");
    attachKeyboard(asElement(textarea), { layout });
    textarea.composeLikeSafari("a");
    expect(textarea.value).toBe("ስa");
    // From the next task on, the same character is an ordinary keystroke again.
    await new Promise((resolve) => setTimeout(resolve, 0));
    textarea.set("ስ");
    textarea.key("a");
    expect(textarea.value).toBe("ሳ");
  });

  it("leaves deletion to the browser: backspace removes a whole syllable", () => {
    const textarea = field();
    attachKeyboard(asElement(textarea), { layout });
    textarea.typeText("s'");
    textarea.backspace();
    expect(textarea.value).toBe("");
    textarea.typeText("sa");
    expect(textarea.value).toBe("ሳ");
  });

  it("edits directly, and reports the edit, when the editing command does nothing", () => {
    for (const behaviour of ["refuse", "ignore", "throw"] as const) {
      document.commandBehaviour = behaviour;
      const textarea = field("ስ");
      attachKeyboard(asElement(textarea), { layout });
      textarea.key("a");
      expect(textarea.value).toBe("ሳ");
      expect(textarea.selectionStart).toBe(1);
      const last = textarea.inputEvents().at(-1) as FakeEvent;
      expect([last.inputType, last.data]).toEqual(["insertText", "ሳ"]);
      textarea.set("x");
      textarea.key("x");
      expect(textarea.value).toBe("");
      expect(textarea.inputEvents().at(-1)?.inputType).toBe("deleteContent");
    }
  });

  it("skips the report of a direct edit when the element has no window", () => {
    document.commandBehaviour = "refuse";
    (document as { defaultView: unknown }).defaultView = null;
    const textarea = field("ስ");
    attachKeyboard(asElement(textarea), { layout });
    textarea.key("a");
    expect(textarea.value).toBe("ሳ");
    expect(textarea.inputEvents()).toEqual([]);
  });

  it("leaves the field alone while switched off", () => {
    const textarea = field();
    const keyboard = attachKeyboard(asElement(textarea), { layout, enabled: false });
    textarea.typeText("sa");
    expect(textarea.value).toBe("sa");
    keyboard.enable();
    textarea.typeText("sa");
    expect(textarea.value).toBe("saሳ");
  });

  it("ignores inputs whose type has no selection at the moment", () => {
    const input = new FakeField(document, "input", "text");
    attachKeyboard(asElement(input), { layout });
    input.selectionStart = input.selectionEnd = null;
    input.key("s");
    expect(document.commands).toEqual([]);
  });

  it("leaves a layout's error to the caller, forgetting the state", () => {
    const broken: KeyboardLayout = {
      id: "broken",
      name: "Broken",
      languages: ["am"],
      process: () => {
        throw new Error("broken layout");
      },
    };
    const textarea = field();
    attachKeyboard(asElement(textarea), { layout: broken });
    expect(() => textarea.key("s")).toThrow("broken layout");
    expect(textarea.value).toBe("");
  });
});

describe("paste", () => {
  it("keeps pasted text as it is by default", () => {
    const textarea = field("ስ");
    attachKeyboard(asElement(textarea), { layout });
    textarea.paste("a sa");
    expect(textarea.value).toBe("ስa sa");
  });

  it("converts pasted text on its own when asked", () => {
    const textarea = field("ስ");
    const keyboard = attachKeyboard(asElement(textarea), { layout, convertPaste: true });
    textarea.paste("a sa");
    expect(textarea.value).toBe("ስa ሳ");
    expect(document.commands).toEqual(["insertText"]);
    // Text the layout leaves as it is, and an empty clipboard, are pasted by the browser.
    textarea.paste("ሰላም");
    textarea.paste("");
    textarea.paste(null);
    expect(textarea.value).toBe("ስa ሳሰላም");
    expect(document.commands).toEqual(["insertText"]);
    keyboard.setConvertPaste(false);
    textarea.paste("sa");
    expect(textarea.value).toBe("ስa ሳሰላምsa");
  });

  it("is not converted while switched off or without a selection", () => {
    const textarea = field();
    const keyboard = attachKeyboard(asElement(textarea), { layout, convertPaste: true });
    keyboard.disable();
    textarea.paste("sa");
    keyboard.enable();
    textarea.selectionStart = textarea.selectionEnd = null;
    textarea.paste("sa");
    expect(document.commands).toEqual([]);
  });
});

describe("attachKeyboard on a contenteditable element", () => {
  it("converts keystrokes in the text node the caret is in", () => {
    const editable = new FakeEditable(document, "ሰላም ");
    editable.select(editable.childNodes[0] as FakeText, 4);
    attachKeyboard(asElement(editable), { layout });
    editable.typeText("sa s");
    expect(editable.text).toBe("ሰላም ሳ ስ");
    expect(document.commands).toEqual(["insertText", "insertText", "insertText"]);
  });

  it("continues the text node before a caret placed between nodes", () => {
    const editable = new FakeEditable(document, "ስ", new FakeChildElement());
    editable.select(editable, 1);
    attachKeyboard(asElement(editable), { layout });
    editable.key("a");
    expect(editable.text).toBe("ሳ[el]");
  });

  it("doesn't compose across other elements", () => {
    const editable = new FakeEditable(document, "ስ", new FakeChildElement());
    editable.select(editable, 2);
    attachKeyboard(asElement(editable), { layout });
    editable.key("a");
    expect(editable.text).toBe("ስ[el]a");
  });

  it("starts in an empty element", () => {
    const editable = new FakeEditable(document);
    editable.select(editable, 0);
    attachKeyboard(asElement(editable), { layout });
    editable.typeText("sa");
    expect(editable.text).toBe("ሳ");
  });

  it("replaces a selection, and deletes when a rule adds nothing", () => {
    const editable = new FakeEditable(document, "ስxyz");
    const text = editable.childNodes[0] as FakeText;
    editable.select(text, 1, text, 3);
    attachKeyboard(asElement(editable), { layout });
    editable.key("a");
    expect(editable.text).toBe("ሳz");
    const second = new FakeEditable(document, "ስab");
    const secondText = second.childNodes[0] as FakeText;
    second.select(secondText, 1, secondText, 2);
    attachKeyboard(asElement(second), { layout });
    second.key("'");
    expect(second.text).toBe("ስb");
    expect(document.commands).toEqual(["insertText", "delete"]);
  });

  it("edits directly, and reports the edit, when the editing command does nothing", () => {
    document.commandBehaviour = "refuse";
    const editable = new FakeEditable(document, "ስb");
    const text = editable.childNodes[0] as FakeText;
    editable.select(text, 1);
    attachKeyboard(asElement(editable), { layout });
    editable.key("a");
    expect(editable.text).toBe("ሳb");
    expect(editable.inputEvents().at(-1)?.data).toBe("ሳ");
    // The caret ends after the inserted text.
    editable.key("q");
    expect(editable.text).toBe("ሳqb");
  });

  it("deletes directly when the command does nothing and the rule adds nothing", () => {
    document.commandBehaviour = "refuse";
    const editable = new FakeEditable(document, "ስab");
    const text = editable.childNodes[0] as FakeText;
    editable.select(text, 1, text, 2);
    attachKeyboard(asElement(editable), { layout });
    editable.key("'");
    expect(editable.text).toBe("ስb");
    expect(editable.inputEvents().at(-1)?.inputType).toBe("deleteContent");
  });

  it("ignores keystrokes without a selection in the element", () => {
    const editable = new FakeEditable(document, "ስ");
    attachKeyboard(asElement(editable), { layout });
    // No range at all, a range outside the element, and no selection object.
    editable.key("a");
    const outside = new FakeEditable(document, "x");
    editable.select(outside.childNodes[0] as FakeText, 0);
    document.focused = editable;
    editable.key("b");
    document.hasSelection = false;
    editable.key("c");
    expect(document.commands).toEqual([]);
    expect(editable.text).toBe("ስ");
  });
});

describe("the controller", () => {
  it("switches conversion and layouts, and reports each change", () => {
    const textarea = field();
    const keyboard = attachKeyboard(asElement(textarea), { layout: "adapter-test", registry });
    const changes: KeyboardSettings[] = [];
    keyboard.on("change", (settings) => changes.push(settings));
    expect([keyboard.enabled, keyboard.layout, keyboard.convertPaste]).toEqual([
      true,
      layout,
      false,
    ]);
    expect(keyboard.toggle()).toBe(false);
    expect(keyboard.toggle()).toBe(true);
    expect(keyboard.toggle(true)).toBe(true);
    keyboard.disable();
    keyboard.setLayout("adapter-other");
    keyboard.setConvertPaste(true);
    keyboard.setConvertPaste(true);
    expect(
      changes.map((change) => [change.enabled, change.layout.id, change.convertPaste]),
    ).toEqual([
      [false, "adapter-test", false],
      [true, "adapter-test", false],
      [false, "adapter-test", false],
      [false, "adapter-other", false],
      [false, "adapter-other", true],
    ]);
    expect(Object.isFrozen(changes[0])).toBe(true);
    keyboard.enable();
    textarea.typeText("s");
    expect(textarea.value).toBe("ሰ");
    keyboard.setLayout(layout);
    expect(keyboard.layout).toBe(layout);
  });

  it("rejects bad changes without applying them", () => {
    const keyboard = attachKeyboard(asElement(field()), { layout: "adapter-test", registry });
    expect(() => keyboard.setLayout("missing")).toThrow(
      expect.objectContaining({ code: "UNKNOWN_ID" }),
    );
    expect(() => keyboard.setConvertPaste("yes" as unknown as boolean)).toThrow(ValidationError);
    expect(() => keyboard.toggle("yes" as unknown as boolean)).toThrow(ValidationError);
    expect([keyboard.layout, keyboard.convertPaste, keyboard.enabled]).toEqual([
      layout,
      false,
      true,
    ]);
  });

  it("is removed by destroy, after which the element can have another", () => {
    const textarea = field();
    const keyboard = attachKeyboard(asElement(textarea), { layout });
    const listener = vi.fn();
    keyboard.on("change", listener);
    keyboard.destroy();
    keyboard.destroy();
    expect(keyboard.destroyed).toBe(true);
    expect(textarea.listenerCount()).toBe(0);
    textarea.typeText("sa");
    expect(textarea.value).toBe("sa");
    expect(() => keyboard.enable()).toThrow(/destroyed/);
    expect(() => keyboard.setLayout(layout)).toThrow(/destroyed/);
    expect(() => keyboard.setConvertPaste(true)).toThrow(/destroyed/);
    expect(listener).not.toHaveBeenCalled();
    const again = attachKeyboard(asElement(textarea), { layout });
    expect(again.destroyed).toBe(false);
    expect(Object.isFrozen(again)).toBe(true);
  });

  it("takes its defaults from the global configuration", () => {
    expect(() => attachKeyboard(asElement(field()))).toThrow(/No keyboard layout/);
    configure({ keyboard: { layout: "adapter-test", enabled: false } });
    const keyboard = attachKeyboard(asElement(field()), { registry });
    expect([keyboard.layout, keyboard.enabled]).toEqual([layout, false]);
  });

  it("rejects bad arguments", () => {
    expect(() => attachKeyboard(asElement(field()), { layout, enabled: "yes" } as never)).toThrow(
      ValidationError,
    );
    expect(() => attachKeyboard(asElement(field()), { layout, colour: "red" } as never)).toThrow(
      /colour/,
    );
    expect(() => attachKeyboard(asElement(field()), null as never)).toThrow(ValidationError);
    expect(() => attachKeyboard(null as never, { layout })).toThrow(/needs an element, got null/);
    expect(() => attachKeyboard({} as never, { layout })).toThrow(EthiopicError);
    const textarea = asElement(field());
    attachKeyboard(textarea, { layout });
    expect(() => attachKeyboard(textarea, { layout })).toThrow(/already has a keyboard/);
    const email = new FakeField(document, "input", "email");
    expect(() => attachKeyboard(asElement(email), { layout })).toThrow(/type="email"/);
    expect(() => attachKeyboard(asElement(field()), { layout: "missing", registry })).toThrow(
      expect.objectContaining({ code: "UNKNOWN_ID" }),
    );
  });
});
