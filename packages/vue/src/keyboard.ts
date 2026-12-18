import type { KeyboardLayout, Registry } from "@ethiopic/core";
import { describeValue, EthiopicError, getGlobalConfig, ValidationError } from "@ethiopic/core";
import { resolveLayout } from "@ethiopic/keyboard";
import type { KeyboardController } from "@ethiopic/keyboard/dom";
import { attachKeyboard } from "@ethiopic/keyboard/dom";
import type { ComponentPublicInstance, MaybeRefOrGetter, Ref, ShallowRef } from "vue";
import { computed, ref, shallowReadonly, shallowRef, toValue, watch } from "vue";

/** An element, or a component whose root element is the one to type in. */
export type KeyboardTarget = HTMLElement | ComponentPublicInstance | null | undefined;

export interface UseEthiopicKeyboardOptions {
  /**
   * The element to type in, as a template ref or getter. Default: the returned `target` ref,
   * which you bind with `ref="target"`.
   */
  readonly target?: MaybeRefOrGetter<KeyboardTarget>;
  /**
   * The layout, by id or as an object. Default: the global `keyboard.layout` setting, which must
   * then be set. A ref or getter is followed when it changes.
   */
  readonly layout?: MaybeRefOrGetter<string | KeyboardLayout | undefined>;
  /** Whether conversion is on. Default: the global `keyboard.enabled` setting. Followed. */
  readonly enabled?: MaybeRefOrGetter<boolean | undefined>;
  /** Whether pasted text is converted as well. Default `false`. Followed. */
  readonly convertPaste?: MaybeRefOrGetter<boolean | undefined>;
  /** Where a layout id is looked up. Default: the shared registry with the built-in layouts. */
  readonly registry?: Registry<KeyboardLayout>;
}

/** The keyboard of one element, and its settings as refs. */
export interface EthiopicKeyboard {
  /** The element typed in. Bind it with `ref="target"` when no `target` option is given. */
  readonly target: Ref<KeyboardTarget>;
  /** The current layout. Change it with `setLayout`. */
  readonly layout: Readonly<ShallowRef<KeyboardLayout>>;
  /** Whether conversion is on; writable, so `v-model` on a checkbox works. */
  readonly enabled: Ref<boolean>;
  /** Whether pasted text is converted as well; writable. */
  readonly convertPaste: Ref<boolean>;
  /**
   * Switches to another layout.
   *
   * @throws EthiopicError (`UNKNOWN_ID`) for an id nobody registered; nothing changes.
   */
  setLayout(layout: string | KeyboardLayout): void;
  setEnabled(enabled: boolean): void;
  /** Switches conversion on or off. Returns the new state. */
  toggle(): boolean;
  setConvertPaste(convertPaste: boolean): void;
  /** The attached keyboard's controller, or `null` while there is no element. */
  readonly controller: Readonly<ShallowRef<KeyboardController | null>>;
}

function checkBoolean(name: string, value: unknown): void {
  if (value !== undefined && typeof value !== "boolean") {
    throw new ValidationError("Keyboard options", [
      { path: name, message: `must be true or false, got ${describeValue(value)}` },
    ]);
  }
}

/** The element of a template ref: an element, or a component's root element. */
export function toElement(target: KeyboardTarget): HTMLElement | null {
  if (target === null || target === undefined) return null;
  // A component with several root nodes has a text node as $el: there is no one element.
  const element = ("$el" in target ? target.$el : target) as Node | null;
  return element?.nodeType === 1 ? (element as HTMLElement) : null;
}

/**
 * Ethiopic typing in one element (SRS §6.5). The keyboard is attached when the element is
 * mounted and removed, with all its event listeners, when the element goes away or the
 * component's scope ends. During server rendering nothing is attached.
 *
 * @example
 * <script setup>
 * const { target, enabled } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
 * </script>
 * <template>
 *   <textarea ref="target" lang="am"></textarea>
 *   <label><input v-model="enabled" type="checkbox" /> Ethiopic typing</label>
 * </template>
 *
 * @throws EthiopicError (`UNKNOWN_ID`) for an unknown layout id, and (`INVALID_VALUE`) when no
 *   layout is given or configured; ValidationError for options that aren't true or false.
 */
export function useEthiopicKeyboard(options: UseEthiopicKeyboardOptions = {}): EthiopicKeyboard {
  const { registry } = options;
  const defaults = getGlobalConfig().get().keyboard;
  const givenLayout = toValue(options.layout) ?? defaults.layout;
  if (givenLayout === null) {
    throw new EthiopicError(
      "INVALID_VALUE",
      'No keyboard layout: pass useEthiopicKeyboard({ layout }) or configure({ keyboard: { layout: "…" } })',
    );
  }
  const givenEnabled = toValue(options.enabled);
  const givenConvertPaste = toValue(options.convertPaste);
  checkBoolean("enabled", givenEnabled);
  checkBoolean("convertPaste", givenConvertPaste);

  const layout = shallowRef(resolveLayout(givenLayout, registry));
  const enabled = ref(givenEnabled ?? defaults.enabled);
  const convertPaste = ref(givenConvertPaste ?? false);
  const controller = shallowRef<KeyboardController | null>(null);
  const target: Ref<KeyboardTarget> =
    options.target === undefined
      ? shallowRef<KeyboardTarget>(null)
      : computed(() => toValue(options.target));
  const element = computed(() => toElement(target.value));

  const setLayout = (next: string | KeyboardLayout): void => {
    layout.value = resolveLayout(next, registry);
  };
  const setEnabled = (next: boolean): void => {
    checkBoolean("enabled", next);
    enabled.value = next;
  };
  const setConvertPaste = (next: boolean): void => {
    checkBoolean("convertPaste", next);
    convertPaste.value = next;
  };

  // Options given as refs or getters win when they change.
  watch(
    () => toValue(options.layout),
    (next) => {
      if (next !== undefined) setLayout(next);
    },
  );
  watch(
    () => toValue(options.enabled),
    (next) => {
      if (next !== undefined) setEnabled(next);
    },
  );
  watch(
    () => toValue(options.convertPaste),
    (next) => {
      if (next !== undefined) setConvertPaste(next);
    },
  );

  watch(
    element,
    (current, _previous, onCleanup) => {
      if (current === null) return;
      const keyboard = attachKeyboard(current, {
        layout: layout.value,
        enabled: enabled.value,
        convertPaste: convertPaste.value,
        ...(registry === undefined ? {} : { registry }),
      });
      // Changes made through the controller itself show up in the refs too.
      const unsubscribe = keyboard.on("change", (settings) => {
        layout.value = settings.layout;
        enabled.value = settings.enabled;
        convertPaste.value = settings.convertPaste;
      });
      controller.value = keyboard;
      onCleanup(() => {
        unsubscribe();
        keyboard.destroy();
        controller.value = null;
      });
    },
    { immediate: true, flush: "post" },
  );

  watch([controller, layout, enabled, convertPaste], ([keyboard, nextLayout, on, paste]) => {
    if (keyboard === null) return;
    if (keyboard.layout !== nextLayout) keyboard.setLayout(nextLayout);
    keyboard.toggle(on);
    keyboard.setConvertPaste(paste);
  });

  return {
    target,
    layout: shallowReadonly(layout),
    enabled,
    convertPaste,
    setLayout,
    setEnabled,
    toggle: () => (enabled.value = !enabled.value),
    setConvertPaste,
    controller: shallowReadonly(controller),
  };
}
