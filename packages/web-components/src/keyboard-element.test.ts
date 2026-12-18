import type { KeyboardLayout } from "@ethiopic/core";
import { configure, getGlobalConfig } from "@ethiopic/core";
import { createRuleLayout, getKeyboardLayouts } from "@ethiopic/keyboard";
import type { KeyboardSettings } from "@ethiopic/keyboard/dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { defineEthiopicElements } from "./define.js";
import type { EthiopicKeyboardElement } from "./keyboard-element.js";
import { KEYBOARD_CHANGE_EVENT } from "./keyboard-element.js";
import { typeText } from "./test-support/dom.js";

const registered: KeyboardLayout = createRuleLayout({
  id: "element-test",
  name: "Element test",
  languages: ["am"],
  rules: [{ key: "x", output: "ኸ" }],
});
const unregistered: KeyboardLayout = createRuleLayout({
  id: "element-unregistered",
  name: "Element unregistered",
  languages: ["am"],
  rules: [{ key: "q", output: "ቀ" }],
});

beforeAll(() => {
  getKeyboardLayouts().register(registered);
  defineEthiopicElements();
});

afterEach(() => {
  document.body.replaceChildren();
  getGlobalConfig().reset();
});

function create(html: string): EthiopicKeyboardElement {
  document.body.innerHTML = html;
  return document.querySelector("ethiopic-keyboard")!;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("<ethiopic-keyboard>", () => {
  it("types in the text field inside it", () => {
    const element = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><label>Message <textarea></textarea></label></ethiopic-keyboard>',
    );
    const textarea = element.querySelector("textarea")!;
    expect(element.controller?.element).toBe(textarea);
    typeText(textarea, "selam");
    expect(textarea.value).toBe("ሰላም");
    expect([element.layout, element.enabled, element.convertPaste]).toEqual([
      "amharic-mnemonic",
      true,
      false,
    ]);
  });

  it("skips fields without a text selection and finds editable elements", () => {
    const element = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><input type="checkbox"><input type="number"><div contenteditable="false"></div><input type="SEARCH"></ethiopic-keyboard>',
    );
    expect(element.controller?.element).toBe(element.querySelector("input[type=SEARCH]"));
    const editable = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><p contenteditable></p></ethiopic-keyboard>',
    );
    expect(editable.controller?.element).toBe(editable.querySelector("p"));
  });

  it("reads its settings from attributes and the global configuration", () => {
    configure({ keyboard: { layout: "amharic-mnemonic", enabled: false } });
    const element = create("<ethiopic-keyboard convert-paste><input></ethiopic-keyboard>");
    expect([element.layout, element.enabled, element.convertPaste]).toEqual([
      "amharic-mnemonic",
      false,
      true,
    ]);
    const on = create('<ethiopic-keyboard enabled="true"><input></ethiopic-keyboard>');
    expect(on.enabled).toBe(true);
    const off = create('<ethiopic-keyboard enabled="FALSE"><input></ethiopic-keyboard>');
    expect(off.enabled).toBe(false);
  });

  it("follows attribute and property changes", () => {
    const element = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><input></ethiopic-keyboard>',
    );
    const controller = element.controller!;
    element.setAttribute("layout", "element-test");
    expect(controller.layout).toBe(registered);
    element.enabled = false;
    expect([controller.enabled, element.getAttribute("enabled")]).toEqual([false, "false"]);
    element.convertPaste = true;
    expect(controller.convertPaste).toBe(true);
    element.convertPaste = false;
    expect([controller.convertPaste, element.hasAttribute("convert-paste")]).toEqual([
      false,
      false,
    ]);
    element.layout = "amharic-mnemonic";
    expect(controller.layout.id).toBe("amharic-mnemonic");
    element.removeAttribute("enabled");
    expect(controller.enabled).toBe(true);
    // Without the attribute, the configured layout applies, if there is one.
    element.removeAttribute("layout");
    expect(controller.layout.id).toBe("amharic-mnemonic");
    configure({ keyboard: { layout: "element-test" } });
    element.layout = "amharic-mnemonic";
    element.removeAttribute("layout");
    expect(controller.layout).toBe(registered);
  });

  it("reflects changes made through the controller and reports them", () => {
    const element = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><input></ethiopic-keyboard>',
    );
    const events: KeyboardSettings[] = [];
    document.body.addEventListener(KEYBOARD_CHANGE_EVENT, (event) => events.push(event.detail));
    const controller = element.controller!;
    controller.disable();
    controller.setConvertPaste(true);
    controller.setLayout(registered);
    expect(element.getAttribute("enabled")).toBe("false");
    expect(element.hasAttribute("convert-paste")).toBe(true);
    expect(element.getAttribute("layout")).toBe("element-test");
    // A layout nobody registered leaves the attribute alone.
    controller.setLayout(unregistered);
    expect([element.getAttribute("layout"), element.layout]).toEqual([
      "element-test",
      "element-unregistered",
    ]);
    controller.enable();
    expect(element.getAttribute("enabled")).toBe("true");
    expect(events.map((settings) => [settings.enabled, settings.layout.id])).toEqual([
      [false, "amharic-mnemonic"],
      [false, "amharic-mnemonic"],
      [false, "element-test"],
      [false, "element-unregistered"],
      [true, "element-unregistered"],
    ]);
  });

  it("attaches to a field added later, and moves when the field is replaced", async () => {
    const element = create('<ethiopic-keyboard layout="amharic-mnemonic"></ethiopic-keyboard>');
    expect(element.controller).toBeNull();
    expect([element.layout, element.enabled, element.convertPaste]).toEqual([
      "amharic-mnemonic",
      true,
      false,
    ]);
    const first = document.createElement("textarea");
    element.append(first);
    await flush();
    const controller = element.controller!;
    expect(controller.element).toBe(first);
    const second = document.createElement("input");
    first.replaceWith(second);
    await flush();
    expect(controller.destroyed).toBe(true);
    expect(element.controller?.element).toBe(second);
    second.remove();
    await flush();
    expect(element.controller).toBeNull();
    // Unrelated changes inside leave the keyboard alone.
    element.append(first);
    await flush();
    const current = element.controller!;
    element.append(document.createElement("span"));
    await flush();
    expect(element.controller).toBe(current);
  });

  it("removes the keyboard when it leaves the page, and attaches again when it comes back", async () => {
    const element = create(
      '<ethiopic-keyboard layout="amharic-mnemonic"><textarea></textarea></ethiopic-keyboard>',
    );
    const textarea = element.querySelector("textarea")!;
    const controller = element.controller!;
    const listener = vi.fn();
    document.body.addEventListener(KEYBOARD_CHANGE_EVENT, listener);
    element.remove();
    expect(controller.destroyed).toBe(true);
    expect(element.controller).toBeNull();
    typeText(textarea, "sa");
    expect(textarea.value).toBe("sa");
    // Attribute changes while it is away are kept for later.
    element.setAttribute("enabled", "false");
    textarea.append(document.createTextNode(""));
    await flush();
    expect(listener).not.toHaveBeenCalled();
    document.body.append(element);
    expect(element.controller?.enabled).toBe(false);
  });

  it("can be created with document.createElement before it is connected", () => {
    const element = document.createElement("ethiopic-keyboard");
    element.layout = "amharic-mnemonic";
    element.enabled = true;
    element.convertPaste = true;
    element.append(document.createElement("textarea"));
    document.body.append(element);
    expect([element.controller?.layout.id, element.controller?.convertPaste]).toEqual([
      "amharic-mnemonic",
      true,
    ]);
  });

  it("is empty-handed without a layout", () => {
    const element = document.createElement("ethiopic-keyboard");
    expect(element.layout).toBe("");
  });
});
