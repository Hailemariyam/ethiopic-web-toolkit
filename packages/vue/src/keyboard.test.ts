import type { KeyboardLayout } from "@ethiopic/core";
import {
  configure,
  createLayoutRegistry,
  EthiopicError,
  getGlobalConfig,
  ValidationError,
} from "@ethiopic/core";
import { createRuleLayout } from "@ethiopic/keyboard";
import type { App } from "vue";
import { createApp, defineComponent, effectScope, h, nextTick, ref, shallowRef } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import type { EthiopicKeyboard, UseEthiopicKeyboardOptions } from "./keyboard.js";
import { toElement, useEthiopicKeyboard } from "./keyboard.js";
import { typeText } from "./test-support/dom.js";

const custom: KeyboardLayout = createRuleLayout({
  id: "vue-test",
  name: "Vue test",
  languages: ["am"],
  rules: [{ key: "x", output: "ኸ" }],
});

let app: App | undefined;
let latest: EthiopicKeyboard;

afterEach(() => {
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
  getGlobalConfig().reset();
});

/** Mounts a component that types in a textarea bound to the returned `target` ref. */
function mount(options?: UseEthiopicKeyboardOptions, show = ref(true)) {
  const Component = defineComponent({
    setup() {
      latest = useEthiopicKeyboard(options);
      return () => (show.value ? h("textarea", { ref: latest.target }) : null);
    },
  });
  const container = document.createElement("div");
  document.body.append(container);
  app = createApp(Component);
  app.config.warnHandler = () => {};
  app.mount(container);
  return { container, textarea: () => container.querySelector("textarea")! };
}

describe("useEthiopicKeyboard", () => {
  it("attaches a keyboard once the element is mounted", async () => {
    const { textarea } = mount({ layout: "amharic-mnemonic" });
    await nextTick();
    expect(latest.controller.value?.element).toBe(textarea());
    expect([latest.layout.value.id, latest.enabled.value, latest.convertPaste.value]).toEqual([
      "amharic-mnemonic",
      true,
      false,
    ]);
    typeText(textarea(), "selam");
    expect(textarea().value).toBe("ሰላም");
  });

  it("takes its defaults from the global configuration", async () => {
    configure({ keyboard: { layout: "amharic-mnemonic", enabled: false } });
    const { textarea } = mount();
    await nextTick();
    expect([latest.layout.value.id, latest.enabled.value]).toEqual(["amharic-mnemonic", false]);
    typeText(textarea(), "sa");
    expect(textarea().value).toBe("sa");
  });

  it("checks its options", () => {
    const scope = effectScope();
    scope.run(() => {
      expect(() => useEthiopicKeyboard()).toThrow(EthiopicError);
      expect(() => useEthiopicKeyboard({ layout: "missing" })).toThrow(
        expect.objectContaining({ code: "UNKNOWN_ID" }),
      );
      expect(() =>
        useEthiopicKeyboard({ layout: "amharic-mnemonic", enabled: "yes" as unknown as boolean }),
      ).toThrow(ValidationError);
    });
    scope.stop();
  });

  it("follows its refs and setters", async () => {
    const { textarea } = mount({ layout: "amharic-mnemonic" });
    await nextTick();
    const controller = latest.controller.value!;
    expect(latest.toggle()).toBe(false);
    await nextTick();
    expect(controller.enabled).toBe(false);
    latest.enabled.value = true;
    latest.convertPaste.value = true;
    await nextTick();
    expect([controller.enabled, controller.convertPaste]).toEqual([true, true]);
    latest.setEnabled(false);
    latest.setConvertPaste(false);
    await nextTick();
    expect([controller.enabled, controller.convertPaste]).toEqual([false, false]);
    latest.setEnabled(true);
    latest.setLayout(custom);
    await nextTick();
    expect(controller.layout).toBe(custom);
    typeText(textarea(), "x");
    expect(textarea().value).toBe("ኸ");
    expect(() => latest.setLayout("missing")).toThrow(EthiopicError);
    expect(() => latest.setEnabled(1 as unknown as boolean)).toThrow(ValidationError);
    expect(() => latest.setConvertPaste(1 as unknown as boolean)).toThrow(ValidationError);
    expect(latest.layout.value).toBe(custom);
  });

  it("follows options given as refs and getters", async () => {
    const layout = shallowRef<string | KeyboardLayout | undefined>("amharic-mnemonic");
    const enabled = ref<boolean | undefined>(true);
    const convertPaste = ref<boolean | undefined>(false);
    mount({ layout, enabled: () => enabled.value, convertPaste });
    await nextTick();
    const controller = latest.controller.value!;
    layout.value = custom;
    enabled.value = false;
    convertPaste.value = true;
    await nextTick();
    expect([controller.layout, controller.enabled, controller.convertPaste]).toEqual([
      custom,
      false,
      true,
    ]);
    // Going back to undefined keeps the current settings.
    layout.value = undefined;
    enabled.value = undefined;
    convertPaste.value = undefined;
    await nextTick();
    expect([controller.layout, controller.enabled, controller.convertPaste]).toEqual([
      custom,
      false,
      true,
    ]);
  });

  it("shows changes made through the controller", async () => {
    mount({ layout: "amharic-mnemonic" });
    await nextTick();
    latest.controller.value!.disable();
    latest.controller.value!.setLayout(custom);
    expect([latest.enabled.value, latest.layout.value]).toEqual([false, custom]);
  });

  it("removes the keyboard when the element goes away, and attaches again when it comes back", async () => {
    const show = ref(true);
    const { textarea } = mount({ layout: "amharic-mnemonic" }, show);
    await nextTick();
    const element = textarea();
    const controller = latest.controller.value!;
    show.value = false;
    await nextTick();
    expect(controller.destroyed).toBe(true);
    expect(latest.controller.value).toBeNull();
    typeText(element, "sa");
    expect(element.value).toBe("sa");
    latest.setEnabled(false);
    show.value = true;
    await nextTick();
    expect(latest.controller.value?.enabled).toBe(false);
  });

  it("removes the keyboard when the component unmounts", async () => {
    const { textarea } = mount({ layout: "amharic-mnemonic" });
    await nextTick();
    const element = textarea();
    const controller = latest.controller.value!;
    app!.unmount();
    app = undefined;
    expect(controller.destroyed).toBe(true);
    typeText(element, "sa");
    expect(element.value).toBe("sa");
  });

  it("types in a target given as an option, or in a component's root element", async () => {
    const field = document.createElement("textarea");
    const target = shallowRef<HTMLTextAreaElement | null>(null);
    const scope = effectScope();
    const keyboard = scope.run(() => useEthiopicKeyboard({ layout: "amharic-mnemonic", target }))!;
    target.value = field;
    await nextTick();
    expect(keyboard.controller.value?.element).toBe(field);
    typeText(field, "sa");
    expect(field.value).toBe("ሳ");
    scope.stop();
    expect(keyboard.controller.value).toBeNull();

    expect(toElement({ $el: field } as never)).toBe(field);
    expect(toElement({ $el: document.createTextNode("") } as never)).toBeNull();
    expect(toElement({ $el: null } as never)).toBeNull();
    expect(toElement(undefined)).toBeNull();
  });

  it("uses a custom layout registry", async () => {
    const registry = createLayoutRegistry({ layouts: [custom] });
    const { textarea } = mount({ layout: "vue-test", registry });
    await nextTick();
    typeText(textarea(), "x");
    expect(textarea().value).toBe("ኸ");
    expect(() => latest.setLayout("amharic-mnemonic")).toThrow(EthiopicError);
  });

  it("works with v-model on the textarea", async () => {
    const text = ref("");
    const Component = defineComponent({
      setup() {
        const keyboard = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
        return () =>
          h("textarea", {
            ref: keyboard.target,
            value: text.value,
            onInput: (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value),
          });
      },
    });
    const container = document.createElement("div");
    app = createApp(Component);
    app.mount(container);
    await nextTick();
    typeText(container.querySelector("textarea")!, "selam");
    expect(text.value).toBe("ሰላም");
  });
});
