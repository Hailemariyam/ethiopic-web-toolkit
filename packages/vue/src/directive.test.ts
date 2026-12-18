import type { KeyboardLayout } from "@ethiopic/core";
import { configure, getGlobalConfig } from "@ethiopic/core";
import { createRuleLayout } from "@ethiopic/keyboard";
import type { App } from "vue";
import { createApp, defineComponent, h, nextTick, ref, withDirectives } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import type { EthiopicKeyboardBinding } from "./directive.js";
import { getKeyboardController, vEthiopicKeyboard } from "./directive.js";
import { EthiopicPlugin } from "./plugin.js";
import { typeText } from "./test-support/dom.js";

const custom: KeyboardLayout = createRuleLayout({
  id: "vue-directive-test",
  name: "Vue directive test",
  languages: ["am"],
  rules: [{ key: "x", output: "ኸ" }],
});

let app: App | undefined;

afterEach(() => {
  app?.unmount();
  app = undefined;
});

function mount(binding: () => EthiopicKeyboardBinding, show = ref(true)) {
  const Component = defineComponent({
    setup() {
      return () =>
        show.value ? withDirectives(h("textarea"), [[vEthiopicKeyboard, binding()]]) : null;
    },
  });
  const container = document.createElement("div");
  app = createApp(Component);
  app.mount(container);
  return () => container.querySelector("textarea")!;
}

describe("vEthiopicKeyboard", () => {
  it("attaches a keyboard with a layout id", () => {
    const textarea = mount(() => "amharic-mnemonic");
    typeText(textarea(), "selam");
    expect(textarea().value).toBe("ሰላም");
    expect(getKeyboardController(textarea())?.layout.id).toBe("amharic-mnemonic");
  });

  it("applies settings that change, and leaves the others alone", async () => {
    const settings = ref({
      layout: "amharic-mnemonic" as string | KeyboardLayout,
      enabled: true,
      convertPaste: false,
    });
    const count = ref(0);
    const textarea = mount(() => {
      void count.value;
      return { ...settings.value };
    });
    const controller = getKeyboardController(textarea())!;
    settings.value = { layout: custom, enabled: false, convertPaste: true };
    await nextTick();
    expect([controller.layout, controller.enabled, controller.convertPaste]).toEqual([
      custom,
      false,
      true,
    ]);
    // A re-render with the same settings keeps a change made through the controller.
    controller.enable();
    count.value += 1;
    await nextTick();
    expect(controller.enabled).toBe(true);
  });

  it("leaves settings out of the binding to the defaults", async () => {
    const enabled = ref<boolean | undefined>(false);
    const textarea = mount(() => ({ layout: "amharic-mnemonic", enabled: enabled.value }));
    const controller = getKeyboardController(textarea())!;
    expect(controller.enabled).toBe(false);
    enabled.value = undefined;
    await nextTick();
    expect(controller.enabled).toBe(false);
  });

  it("removes the keyboard when the element is unmounted", async () => {
    const show = ref(true);
    const textarea = mount(() => "amharic-mnemonic", show);
    const element = textarea();
    const controller = getKeyboardController(element)!;
    show.value = false;
    await nextTick();
    expect(controller.destroyed).toBe(true);
    expect(getKeyboardController(element)).toBeUndefined();
    typeText(element, "sa");
    expect(element.value).toBe("sa");
  });

  it("takes the configured layout without a value", () => {
    configure({ keyboard: { layout: "amharic-mnemonic" } });
    const textarea = mount(() => undefined);
    typeText(textarea(), "sa");
    expect(textarea().value).toBe("ሳ");
    getGlobalConfig().reset();
  });

  it("is registered for the whole application by the plugin", () => {
    const container = document.createElement("div");
    app = createApp({
      setup: () => () => h("div"),
    });
    app.use(EthiopicPlugin);
    expect(app.directive("ethiopic-keyboard")).toBe(vEthiopicKeyboard);
    app.mount(container);
  });

  it("ignores updates of an element it never attached to", () => {
    const element = document.createElement("textarea");
    const binding = { value: "amharic-mnemonic", oldValue: null } as never;
    expect(() =>
      vEthiopicKeyboard.updated?.(element, binding, null as never, null as never),
    ).not.toThrow();
    expect(vEthiopicKeyboard.getSSRProps?.(binding, null as never)).toEqual({});
  });
});
