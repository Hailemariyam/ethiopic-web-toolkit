import { getGlobalConfig } from "@ethiopic/core";
import { getKeyboardLayouts } from "@ethiopic/keyboard";
import type { KeyboardController, KeyboardSettings } from "@ethiopic/keyboard/dom";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

/** The event `<ethiopic-keyboard>` dispatches after any of its settings changes. */
export const KEYBOARD_CHANGE_EVENT = "ethiopic-keyboard-change";

/** The text fields the element types in: those with a text selection, and editable elements. */
export const KEYBOARD_TARGET_SELECTOR = [
  "textarea",
  "input:not([type])",
  ...["text", "search", "url", "tel", "password"].map((type) => `input[type="${type}" i]`),
  '[contenteditable]:not([contenteditable="false" i])',
].join(", ");

/**
 * `<ethiopic-keyboard>`: Ethiopic typing in the first text field inside it.
 *
 * Attributes: `layout` (a layout id), `enabled` (`"false"` switches conversion off; without it,
 * the global `keyboard.enabled` setting applies) and `convert-paste` (present: pasted text is
 * converted too). The properties of the same names reflect them.
 */
export interface EthiopicKeyboardElement extends HTMLElement {
  /** The current layout's id; setting it sets the `layout` attribute. */
  layout: string;
  enabled: boolean;
  convertPaste: boolean;
  /** The keyboard attached to the field inside, or `null` while there is none. */
  readonly controller: KeyboardController | null;
}

declare global {
  interface HTMLElementTagNameMap {
    "ethiopic-keyboard": EthiopicKeyboardElement;
  }
  interface HTMLElementEventMap {
    [KEYBOARD_CHANGE_EVENT]: CustomEvent<KeyboardSettings>;
  }
}

interface ElementState {
  controller: KeyboardController | null;
  unsubscribe: (() => void) | null;
  observer: MutationObserver | null;
  /** Set while the element writes its own attributes, so it doesn't react to them. */
  reflecting: boolean;
}

// Per-element state lives here rather than in private class members, which Safari supports only
// from 15 (docs/browser-support.md), and rather than in properties a page could see.
const states = new WeakMap<HTMLElement, ElementState>();

function stateOf(element: HTMLElement): ElementState {
  let state = states.get(element);
  if (state === undefined) {
    state = { controller: null, unsubscribe: null, observer: null, reflecting: false };
    states.set(element, state);
  }
  return state;
}

function enabledAttribute(element: HTMLElement): boolean {
  const value = element.getAttribute("enabled");
  return value === null
    ? getGlobalConfig().get().keyboard.enabled
    : value.toLowerCase() !== "false";
}

function detach(state: ElementState): void {
  state.unsubscribe?.();
  state.controller?.destroy();
  state.unsubscribe = null;
  state.controller = null;
}

/** Keeps the attributes in step with changes made through the controller. */
function reflect(element: HTMLElement, state: ElementState, settings: KeyboardSettings): void {
  state.reflecting = true;
  try {
    if (settings.enabled !== enabledAttribute(element)) {
      element.setAttribute("enabled", String(settings.enabled));
    }
    element.toggleAttribute("convert-paste", settings.convertPaste);
    // A layout object nobody registered has no id to put in the attribute.
    const { id } = settings.layout;
    if (element.getAttribute("layout") !== id && getKeyboardLayouts().get(id) === settings.layout) {
      element.setAttribute("layout", id);
    }
  } finally {
    state.reflecting = false;
  }
}

/** Attaches a keyboard to the field inside, or moves it when the field changed. */
function connect(element: HTMLElement): void {
  const state = stateOf(element);
  const target = element.querySelector<HTMLElement>(KEYBOARD_TARGET_SELECTOR);
  if (target === (state.controller?.element ?? null)) return;
  detach(state);
  if (target === null) return;
  const layout = element.getAttribute("layout");
  const controller = attachKeyboard(target, {
    ...(layout === null ? {} : { layout }),
    enabled: enabledAttribute(element),
    convertPaste: element.hasAttribute("convert-paste"),
  });
  state.unsubscribe = controller.on("change", (settings) => {
    reflect(element, state, settings);
    element.dispatchEvent(
      new CustomEvent(KEYBOARD_CHANGE_EVENT, { detail: settings, bubbles: true }),
    );
  });
  state.controller = controller;
}

/**
 * Creates the element class. It is created on request, not when the module loads, because
 * `HTMLElement` doesn't exist during server rendering.
 */
export function createEthiopicKeyboardElement(
  base: typeof HTMLElement = HTMLElement,
): new () => EthiopicKeyboardElement {
  return class extends base implements EthiopicKeyboardElement {
    // A getter rather than a static field, which would compile to a static block (Safari 16.4).
    static get observedAttributes(): string[] {
      return ["layout", "enabled", "convert-paste"];
    }

    get controller(): KeyboardController | null {
      return stateOf(this).controller;
    }

    get layout(): string {
      return this.controller?.layout.id ?? this.getAttribute("layout") ?? "";
    }

    set layout(value: string) {
      this.setAttribute("layout", value);
    }

    get enabled(): boolean {
      return this.controller?.enabled ?? enabledAttribute(this);
    }

    set enabled(value: boolean) {
      this.setAttribute("enabled", String(Boolean(value)));
    }

    get convertPaste(): boolean {
      return this.controller?.convertPaste ?? this.hasAttribute("convert-paste");
    }

    set convertPaste(value: boolean) {
      this.toggleAttribute("convert-paste", Boolean(value));
    }

    connectedCallback(): void {
      // The field may come later: when the parser hasn't reached it yet, or from a framework.
      const state = stateOf(this);
      state.observer = new MutationObserver(() => connect(this));
      state.observer.observe(this, { childList: true, subtree: true });
      connect(this);
    }

    disconnectedCallback(): void {
      const state = stateOf(this);
      state.observer?.disconnect();
      state.observer = null;
      detach(state);
    }

    attributeChangedCallback(name: string): void {
      const { controller, reflecting } = stateOf(this);
      if (controller === null || reflecting) return;
      if (name === "layout") {
        const layout = this.getAttribute("layout") ?? getGlobalConfig().get().keyboard.layout;
        if (layout !== null && layout !== controller.layout.id) controller.setLayout(layout);
      } else if (name === "enabled") {
        controller.toggle(enabledAttribute(this));
      } else {
        controller.setConvertPaste(this.hasAttribute("convert-paste"));
      }
    }
  };
}
