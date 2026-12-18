import type { KeyboardLayout, Registry } from "@ethiopic/core";
import type { KeyboardController } from "@ethiopic/keyboard/dom";
import { attachKeyboard } from "@ethiopic/keyboard/dom";
import type { ObjectDirective } from "vue";

/** The value of `v-ethiopic-keyboard`: settings, or just a layout id. */
export type EthiopicKeyboardBinding =
  | string
  | {
      readonly layout?: string | KeyboardLayout | undefined;
      readonly enabled?: boolean | undefined;
      readonly convertPaste?: boolean | undefined;
      readonly registry?: Registry<KeyboardLayout> | undefined;
    }
  | undefined;

const controllers = new WeakMap<HTMLElement, KeyboardController>();

function settingsOf(binding: EthiopicKeyboardBinding | null) {
  return typeof binding === "string" ? { layout: binding } : (binding ?? {});
}

/** The controller `v-ethiopic-keyboard` attached to an element, if any. */
export function getKeyboardController(element: HTMLElement): KeyboardController | undefined {
  return controllers.get(element);
}

/**
 * `v-ethiopic-keyboard`: Ethiopic typing in an `<input>`, `<textarea>` or contenteditable
 * element, without component state. Settings that change in the binding are applied; settings
 * that stay the same leave changes made through the controller alone.
 *
 * @example
 * <textarea v-ethiopic-keyboard="'amharic-mnemonic'" lang="am"></textarea>
 * <textarea v-ethiopic-keyboard="{ layout: 'amharic-mnemonic', enabled: typing }"></textarea>
 */
export const vEthiopicKeyboard: ObjectDirective<HTMLElement, EthiopicKeyboardBinding> = {
  mounted(element, binding) {
    // Settings left undefined take their defaults.
    const options = Object.fromEntries(
      Object.entries(settingsOf(binding.value)).filter((entry) => entry[1] !== undefined),
    );
    controllers.set(element, attachKeyboard(element, options));
  },
  updated(element, binding) {
    const controller = controllers.get(element);
    if (controller === undefined) return;
    const next = settingsOf(binding.value);
    const previous = settingsOf(binding.oldValue);
    if (next.layout !== undefined && next.layout !== previous.layout) {
      controller.setLayout(next.layout);
    }
    if (next.enabled !== undefined && next.enabled !== previous.enabled) {
      controller.toggle(next.enabled);
    }
    if (next.convertPaste !== undefined && next.convertPaste !== previous.convertPaste) {
      controller.setConvertPaste(next.convertPaste);
    }
  },
  beforeUnmount(element) {
    controllers.get(element)?.destroy();
    controllers.delete(element);
  },
  // Nothing to render on the server: the keyboard is attached in the browser.
  getSSRProps: () => ({}),
};
