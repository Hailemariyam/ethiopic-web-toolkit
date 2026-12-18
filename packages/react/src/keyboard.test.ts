import type { KeyboardLayout } from "@ethiopic/core";
import {
  configure,
  createLayoutRegistry,
  EthiopicError,
  getGlobalConfig,
  ValidationError,
} from "@ethiopic/core";
import { createRuleLayout } from "@ethiopic/keyboard";
import type { KeyboardController } from "@ethiopic/keyboard/dom";
import { act, createElement, StrictMode, useState } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EthiopicKeyboard, UseEthiopicKeyboardOptions } from "./keyboard.js";
import { useEthiopicKeyboard } from "./keyboard.js";
import { typeText } from "./test-support/dom.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const custom: KeyboardLayout = createRuleLayout({
  id: "react-test",
  name: "React test",
  languages: ["am"],
  rules: [{ key: "x", output: "ኸ" }],
});

let container: HTMLDivElement;
let root: Root;
let latest: EthiopicKeyboard;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  getGlobalConfig().reset();
});

function Field(props: { options?: UseEthiopicKeyboardOptions; show?: boolean }) {
  latest = useEthiopicKeyboard(props.options);
  return props.show === false ? null : createElement("textarea", { ref: latest.ref });
}

function render(props: { options?: UseEthiopicKeyboardOptions; show?: boolean }, strict = false) {
  const element = createElement(Field, props);
  act(() => root.render(strict ? createElement(StrictMode, null, element) : element));
}

function textarea(): HTMLTextAreaElement {
  return container.querySelector("textarea")!;
}

describe("useEthiopicKeyboard", () => {
  it("attaches a keyboard to the element once it mounts", () => {
    render({ options: { layout: "amharic-mnemonic" } });
    expect(latest.controller?.element).toBe(textarea());
    expect([latest.layout.id, latest.enabled, latest.convertPaste]).toEqual([
      "amharic-mnemonic",
      true,
      false,
    ]);
    typeText(textarea(), "selam");
    expect(textarea().value).toBe("ሰላም");
  });

  it("takes its defaults from the global configuration", () => {
    configure({ keyboard: { layout: "amharic-mnemonic", enabled: false } });
    render({});
    expect([latest.layout.id, latest.enabled]).toEqual(["amharic-mnemonic", false]);
    typeText(textarea(), "sa");
    expect(textarea().value).toBe("sa");
  });

  it("needs a layout", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render({})).toThrow(EthiopicError);
    expect(() => render({ options: { layout: "missing" } })).toThrow(
      expect.objectContaining({ code: "UNKNOWN_ID" }),
    );
    expect(() =>
      render({ options: { layout: "amharic-mnemonic", enabled: "yes" as unknown as boolean } }),
    ).toThrow(ValidationError);
  });

  it("switches settings through its setters", () => {
    render({ options: { layout: "amharic-mnemonic" } });
    act(() => latest.toggle());
    expect(latest.enabled).toBe(false);
    expect(latest.controller?.enabled).toBe(false);
    typeText(textarea(), "s");
    act(() => latest.setEnabled(true));
    expect(latest.controller?.enabled).toBe(true);
    act(() => latest.setConvertPaste(true));
    expect([latest.convertPaste, latest.controller?.convertPaste]).toEqual([true, true]);
    act(() => latest.setLayout(custom));
    expect(latest.controller?.layout).toBe(custom);
    typeText(textarea(), "x");
    expect(textarea().value).toBe("sኸ");
    act(() => latest.setLayout("amharic-mnemonic"));
    expect(latest.layout.id).toBe("amharic-mnemonic");
    expect(() => latest.setLayout("missing")).toThrow(EthiopicError);
    expect(() => latest.setEnabled(1 as unknown as boolean)).toThrow(ValidationError);
    expect(() => latest.setConvertPaste(1 as unknown as boolean)).toThrow(ValidationError);
    expect(latest.layout.id).toBe("amharic-mnemonic");
  });

  it("does nothing for setters that change nothing", () => {
    render({ options: { layout: "amharic-mnemonic" } });
    const before = latest;
    const listener = vi.fn();
    latest.controller!.on("change", listener);
    act(() => {
      latest.setEnabled(true);
      latest.setConvertPaste(false);
      latest.setLayout("amharic-mnemonic");
    });
    expect(listener).not.toHaveBeenCalled();
    expect(latest.layout).toBe(before.layout);
  });

  it("follows options that change between renders", () => {
    render({ options: { layout: "amharic-mnemonic", enabled: true } });
    act(() => latest.setConvertPaste(true));
    render({ options: { layout: custom, enabled: false, convertPaste: false } });
    expect(latest.controller?.layout).toBe(custom);
    expect([latest.enabled, latest.convertPaste]).toEqual([false, false]);
    // The user's own change stands until the option changes again.
    act(() => latest.setEnabled(true));
    render({ options: { layout: custom, enabled: false, convertPaste: false } });
    expect(latest.enabled).toBe(true);
    // An option that goes back to undefined keeps the current setting.
    render({ options: { layout: custom } });
    expect([latest.layout, latest.enabled]).toEqual([custom, true]);
    expect(() =>
      render({ options: { layout: custom, convertPaste: "no" as unknown as boolean } }),
    ).toThrow(ValidationError);
  });

  it("shows changes made through the controller", () => {
    render({ options: { layout: "amharic-mnemonic" } });
    act(() => latest.controller!.disable());
    expect(latest.enabled).toBe(false);
    act(() => latest.controller!.setLayout(custom));
    expect(latest.layout).toBe(custom);
  });

  it("removes the keyboard and its listeners when the element unmounts", () => {
    render({ options: { layout: "amharic-mnemonic" } });
    const element = textarea();
    const controller = latest.controller as KeyboardController;
    render({ options: { layout: "amharic-mnemonic" }, show: false });
    expect(controller.destroyed).toBe(true);
    expect(latest.controller).toBeNull();
    typeText(element, "sa");
    expect(element.value).toBe("sa");
    // Settings still work without an element, and apply when it comes back.
    act(() => latest.setEnabled(false));
    render({ options: { layout: "amharic-mnemonic" }, show: true });
    expect(latest.controller?.enabled).toBe(false);
  });

  it("works in strict mode, which mounts effects twice", () => {
    render({ options: { layout: "amharic-mnemonic" } }, true);
    expect(latest.controller?.destroyed).toBe(false);
    typeText(textarea(), "selam");
    expect(textarea().value).toBe("ሰላም");
  });

  it("uses a custom layout registry", () => {
    const registry = createLayoutRegistry({ layouts: [custom] });
    render({ options: { layout: "react-test", registry } });
    typeText(textarea(), "x");
    expect(textarea().value).toBe("ኸ");
    expect(() => latest.setLayout("amharic-mnemonic")).toThrow(EthiopicError);
  });

  it("drives a controlled textarea", () => {
    function Controlled() {
      const [value, setValue] = useState("");
      const keyboard = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
      return createElement("div", null, [
        createElement("textarea", {
          key: "field",
          ref: keyboard.ref,
          value,
          onChange: (event: { target: HTMLTextAreaElement }) => setValue(event.target.value),
        }),
        createElement("output", { key: "output" }, value),
      ]);
    }
    act(() => root.render(createElement(Controlled)));
    act(() => typeText(textarea(), "selam"));
    expect(container.querySelector("output")?.textContent).toBe("ሰላም");
  });
});
