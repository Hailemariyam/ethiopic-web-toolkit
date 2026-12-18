import type { KeyboardLayout, Registry } from "@ethiopic/core";
import { describeValue, EthiopicError, getGlobalConfig, ValidationError } from "@ethiopic/core";
import { resolveLayout } from "@ethiopic/keyboard";
import type { KeyboardController, KeyboardSettings } from "@ethiopic/keyboard/dom";
import { attachKeyboard } from "@ethiopic/keyboard/dom";
import { useCallback, useEffect, useRef, useState } from "react";

export interface UseEthiopicKeyboardOptions {
  /**
   * The layout, by id or as an object. Default: the global `keyboard.layout` setting
   * (`configure({ keyboard: { layout } })`), which must then be set. When the value changes
   * between renders, the keyboard switches to it. A layout object is compared by identity, so
   * create it outside the component.
   */
  readonly layout?: string | KeyboardLayout;
  /**
   * Whether conversion is on. Default: the global `keyboard.enabled` setting. When the value
   * changes between renders, the keyboard follows it.
   */
  readonly enabled?: boolean;
  /** Whether pasted text is converted as well. Default `false`. Followed when it changes. */
  readonly convertPaste?: boolean;
  /** Where a layout id is looked up. Default: the shared registry with the built-in layouts. */
  readonly registry?: Registry<KeyboardLayout>;
}

/** The keyboard of one element, and its settings as React state. */
export interface EthiopicKeyboard extends KeyboardSettings {
  /**
   * Callback ref for the `<input>`, `<textarea>` or contenteditable element to type in:
   * `<textarea ref={keyboard.ref} />`.
   */
  readonly ref: (element: HTMLElement | null) => void;
  /**
   * Switches to another layout.
   *
   * @throws EthiopicError (`UNKNOWN_ID`) for an id nobody registered; nothing changes.
   */
  setLayout(layout: string | KeyboardLayout): void;
  setEnabled(enabled: boolean): void;
  /** Switches conversion on or off. */
  toggle(): void;
  setConvertPaste(convertPaste: boolean): void;
  /** The attached keyboard's controller, or `null` until the element is mounted. */
  readonly controller: KeyboardController | null;
}

interface Given {
  readonly layout: string | KeyboardLayout | undefined;
  readonly enabled: boolean | undefined;
  readonly convertPaste: boolean | undefined;
}

function checkBoolean(name: string, value: unknown): void {
  if (value !== undefined && typeof value !== "boolean") {
    throw new ValidationError("Keyboard options", [
      { path: name, message: `must be true or false, got ${describeValue(value)}` },
    ]);
  }
}

function initialSettings(given: Given, registry?: Registry<KeyboardLayout>): KeyboardSettings {
  checkBoolean("enabled", given.enabled);
  checkBoolean("convertPaste", given.convertPaste);
  const defaults = getGlobalConfig().get().keyboard;
  const layout = given.layout ?? defaults.layout;
  if (layout === null) {
    throw new EthiopicError(
      "INVALID_VALUE",
      'No keyboard layout: pass useEthiopicKeyboard({ layout }) or configure({ keyboard: { layout: "…" } })',
    );
  }
  return {
    layout: resolveLayout(layout, registry),
    enabled: given.enabled ?? defaults.enabled,
    convertPaste: given.convertPaste ?? false,
  };
}

function sameSettings(a: KeyboardSettings, b: KeyboardSettings): boolean {
  return a.layout === b.layout && a.enabled === b.enabled && a.convertPaste === b.convertPaste;
}

/**
 * Ethiopic typing in one element (SRS §6.4). Returns a callback ref for the element and the
 * keyboard's settings as state. The keyboard is attached when the element mounts and removed
 * when it unmounts, with all its event listeners; during server rendering nothing is attached.
 *
 * @example
 * function Message() {
 *   const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
 *   return (
 *     <>
 *       <textarea ref={ref} lang="am" />
 *       <button type="button" aria-pressed={enabled} onClick={toggle}>Ethiopic typing</button>
 *     </>
 *   );
 * }
 *
 * @throws EthiopicError (`UNKNOWN_ID`) for an unknown layout id, and (`INVALID_VALUE`) when no
 *   layout is given or configured; ValidationError for options that aren't true or false.
 */
export function useEthiopicKeyboard(options: UseEthiopicKeyboardOptions = {}): EthiopicKeyboard {
  const { registry } = options;
  const current: Given = {
    layout: options.layout,
    enabled: options.enabled,
    convertPaste: options.convertPaste,
  };
  const [given, setGiven] = useState(current);
  const [settings, setSettings] = useState(() => initialSettings(current, registry));
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [controller, setController] = useState<KeyboardController | null>(null);

  // Options that change between renders win over the settings (React's "adjusting state when a
  // prop changes" pattern: no extra effect, no render with stale settings).
  if (
    given.layout !== current.layout ||
    given.enabled !== current.enabled ||
    given.convertPaste !== current.convertPaste
  ) {
    checkBoolean("enabled", current.enabled);
    checkBoolean("convertPaste", current.convertPaste);
    const next = { ...settings };
    if (current.layout !== given.layout && current.layout !== undefined) {
      next.layout = resolveLayout(current.layout, registry);
    }
    if (current.enabled !== given.enabled && current.enabled !== undefined) {
      next.enabled = current.enabled;
    }
    if (current.convertPaste !== given.convertPaste && current.convertPaste !== undefined) {
      next.convertPaste = current.convertPaste;
    }
    setGiven(current);
    if (!sameSettings(next, settings)) setSettings(next);
  }

  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  });

  useEffect(() => {
    if (element === null) return;
    const { layout, enabled, convertPaste } = latest.current;
    const keyboard = attachKeyboard(element, {
      layout,
      enabled,
      convertPaste,
      ...(registry === undefined ? {} : { registry }),
    });
    // Changes made through the controller itself show up in the state too.
    const unsubscribe = keyboard.on("change", (next) => {
      setSettings((previous) =>
        sameSettings(previous, next)
          ? previous
          : { layout: next.layout, enabled: next.enabled, convertPaste: next.convertPaste },
      );
    });
    setController(keyboard);
    return () => {
      unsubscribe();
      keyboard.destroy();
      setController(null);
    };
  }, [element, registry]);

  useEffect(() => {
    if (controller === null) return;
    if (controller.layout !== settings.layout) controller.setLayout(settings.layout);
    controller.toggle(settings.enabled);
    controller.setConvertPaste(settings.convertPaste);
  }, [controller, settings]);

  const setLayout = useCallback(
    (layout: string | KeyboardLayout) => {
      const resolved = resolveLayout(layout, registry);
      setSettings((previous) =>
        previous.layout === resolved ? previous : { ...previous, layout: resolved },
      );
    },
    [registry],
  );
  const setEnabled = useCallback((enabled: boolean) => {
    checkBoolean("enabled", enabled);
    setSettings((previous) => (previous.enabled === enabled ? previous : { ...previous, enabled }));
  }, []);
  const toggle = useCallback(() => {
    setSettings((previous) => ({ ...previous, enabled: !previous.enabled }));
  }, []);
  const setConvertPaste = useCallback((convertPaste: boolean) => {
    checkBoolean("convertPaste", convertPaste);
    setSettings((previous) =>
      previous.convertPaste === convertPaste ? previous : { ...previous, convertPaste },
    );
  }, []);

  return {
    ref: setElement,
    layout: settings.layout,
    enabled: settings.enabled,
    convertPaste: settings.convertPaste,
    setLayout,
    setEnabled,
    toggle,
    setConvertPaste,
    controller,
  };
}
