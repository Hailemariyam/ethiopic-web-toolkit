import type {
  KeyboardLayout,
  KeyboardState,
  Listener,
  Registry,
  Unsubscribe,
  ValidationIssue,
} from "@ethiopic/core";
import {
  codePointLength,
  createEmitter,
  describeValue,
  EthiopicError,
  getGlobalConfig,
  INITIAL_KEYBOARD_STATE,
  isPlainObject,
  unknownKeyIssues,
  ValidationError,
} from "@ethiopic/core";
import { resolveLayout } from "../layouts/registry.js";
import { typeKeys } from "../typing.js";
import type { Caret, TextTarget } from "./text-target.js";
import { createEditableTarget, createFieldTarget, sameCaret } from "./text-target.js";

export interface AttachKeyboardOptions {
  /**
   * The layout, by id or as an object. Default: the `keyboard.layout` setting of the global
   * configuration (`configure({ keyboard: { layout } })`), which must then be set.
   */
  readonly layout?: string | KeyboardLayout;
  /** Where a layout id is looked up. Default: the shared registry with the built-in layouts. */
  readonly registry?: Registry<KeyboardLayout>;
  /** Whether conversion starts switched on. Default: the global `keyboard.enabled` setting. */
  readonly enabled?: boolean;
  /** Whether pasted text is converted as well. Default `false`: pasted text is kept as it is. */
  readonly convertPaste?: boolean;
}

/** What a keyboard is doing: its settings, as reported by `change` events. */
export interface KeyboardSettings {
  /** Whether typed text is converted; when off, the element behaves as if nothing were attached. */
  readonly enabled: boolean;
  readonly layout: KeyboardLayout;
  readonly convertPaste: boolean;
}

export interface KeyboardControllerEvents {
  /** After any setting changes. */
  readonly change: KeyboardSettings;
}

/** Controls the keyboard attached to one element. */
export interface KeyboardController extends KeyboardSettings {
  readonly element: HTMLElement;
  /** Whether `destroy` was called. */
  readonly destroyed: boolean;
  /** Switches conversion on (Ethiopic typing). */
  enable(): void;
  /** Switches conversion off (typing as the operating system's keyboard types). */
  disable(): void;
  /** Switches conversion on or off, or to `force` when given. Returns the new state. */
  toggle(force?: boolean): boolean;
  /**
   * Switches to another layout.
   *
   * @throws EthiopicError (`UNKNOWN_ID`) for an id nobody registered; nothing changes.
   */
  setLayout(layout: string | KeyboardLayout): void;
  setConvertPaste(convertPaste: boolean): void;
  /** Starts the next keystroke afresh, as if the caret had moved. */
  reset(): void;
  /** Removes the keyboard from the element. Calling it again does nothing. */
  destroy(): void;
  on<Type extends keyof KeyboardControllerEvents>(
    type: Type,
    listener: Listener<KeyboardControllerEvents[Type]>,
  ): Unsubscribe;
}

const OPTION_KEYS = ["layout", "registry", "enabled", "convertPaste"] as const;
const attached = new WeakSet<HTMLElement>();

function validateOptions(options: unknown): ValidationIssue[] {
  if (!isPlainObject(options)) {
    return [{ path: "", message: `must be an object, got ${describeValue(options)}` }];
  }
  const issues = unknownKeyIssues(options, OPTION_KEYS);
  for (const key of ["enabled", "convertPaste"] as const) {
    const value = options[key];
    if (value !== undefined && typeof value !== "boolean") {
      issues.push({ path: key, message: `must be true or false, got ${describeValue(value)}` });
    }
  }
  return issues;
}

function isField(element: HTMLElement): element is HTMLInputElement | HTMLTextAreaElement {
  return element.localName === "textarea" || element.localName === "input";
}

function createTarget(element: HTMLElement): TextTarget {
  if (!isField(element)) return createEditableTarget(element);
  if (element.selectionStart === null) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `<input type="${element.type}"> has no text selection to type into; use type "text", "search", "url", "tel" or "password"`,
    );
  }
  return createFieldTarget(element);
}

/**
 * Converts typing in an `<input>`, `<textarea>` or contenteditable element with a keyboard
 * layout (SRS §7.5, mode A). Only text insertion is touched: shortcuts, deletion, undo, input
 * methods (IME composition), dictation and autocomplete work as they do without it. Each
 * keystroke is applied with the browser's own editing command, so the caret, the selection, the
 * undo history and `input` events behave as for ordinary typing.
 *
 * A keystroke composes with the text already before the caret, for as many characters as the
 * layout looks back ({@link KEYBOARD_CONTEXT_LENGTH} at most). In a contenteditable element only
 * the text node the caret is in counts.
 *
 * @example
 * const keyboard = attachKeyboard(textarea, { layout: "amharic-mnemonic" });
 * toggleButton.onclick = () => keyboard.toggle();
 *
 * @throws ValidationError for invalid options.
 * @throws EthiopicError (`UNKNOWN_ID`) for an unknown layout id, and (`INVALID_VALUE`) when no
 *   layout is given or configured, the element already has a keyboard, or an input type has no
 *   text selection.
 */
export function attachKeyboard(
  element: HTMLElement,
  options: AttachKeyboardOptions = {},
): KeyboardController {
  const issues = validateOptions(options);
  if (issues.length > 0) throw new ValidationError("Keyboard options", issues);
  if (
    typeof element !== "object" ||
    element === null ||
    typeof element.addEventListener !== "function"
  ) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `attachKeyboard needs an element, got ${describeValue(element)}`,
    );
  }
  if (attached.has(element)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      "This element already has a keyboard attached; destroy that one first",
    );
  }
  const defaults = getGlobalConfig().get().keyboard;
  const layoutOption = options.layout ?? defaults.layout;
  if (layoutOption === null) {
    throw new EthiopicError(
      "INVALID_VALUE",
      'No keyboard layout: pass options.layout or configure({ keyboard: { layout: "…" } })',
    );
  }
  const registry = options.registry;
  let layout = resolveLayout(layoutOption, registry);
  let enabled = options.enabled ?? defaults.enabled;
  let convertPaste = options.convertPaste ?? false;
  let destroyed = false;
  const target = createTarget(element);
  const emitter = createEmitter<KeyboardControllerEvents>();

  // The layout's state is only valid while the caret stays where the last keystroke left it.
  let state: KeyboardState = INITIAL_KEYBOARD_STATE;
  let expected: Caret | null = null;
  // Set while this keyboard edits, so that the events its own edits cause are left alone.
  let applying = false;
  // Text an input method just committed, until the end of the current task. Safari sends the
  // events of the keystroke that ends a composition after compositionend, with isComposing
  // false (WebKit bugs 165004 and 317127); no keystroke of the user's can come in the same task.
  let committed: string | null = null;

  function forget(): void {
    state = INITIAL_KEYBOARD_STATE;
    expected = null;
  }

  function apply(caret: Caret, deleteBefore: number, text: string): void {
    applying = true;
    try {
      target.replace(caret, deleteBefore, text);
    } finally {
      applying = false;
    }
    expected = target.read();
  }

  function onBeforeInput(event: InputEvent): void {
    if (!enabled || applying) return;
    const data = event.data;
    // A keystroke inserts one character. Anything else, from composition and dictation to
    // deletion and autocomplete, is left to the browser, and the next keystroke starts afresh.
    if (
      event.inputType !== "insertText" ||
      event.isComposing ||
      data === null ||
      data === committed ||
      codePointLength(data) !== 1
    ) {
      forget();
      return;
    }
    const caret = target.read();
    if (!caret) {
      forget();
      return;
    }
    const current = expected && sameCaret(caret, expected) ? state : INITIAL_KEYBOARD_STATE;
    forget();
    const edit = typeKeys(layout, caret.before, data, current);
    state = edit.state;
    // Unhandled keys are inserted by the browser; the input event that follows records where.
    if (!edit.handled) return;
    event.preventDefault();
    apply(caret, edit.deleteBefore, edit.insert);
  }

  function onInput(): void {
    if (enabled && !applying) expected = target.read();
  }

  function onPaste(event: ClipboardEvent): void {
    if (!enabled || !convertPaste || applying) return;
    forget();
    const text = event.clipboardData?.getData("text/plain") ?? "";
    const caret = target.read();
    if (text === "" || !caret) return;
    // Pasted text is converted on its own, as convertText would, not composed with the text
    // around it: it was not typed there.
    const converted = typeKeys(layout, "", text).insert;
    if (converted === text) return;
    event.preventDefault();
    apply(caret, 0, converted);
  }

  function onCompositionEnd(event: CompositionEvent): void {
    forget();
    const text = event.data;
    committed = text;
    setTimeout(() => {
      if (committed === text) committed = null;
    }, 0);
  }

  element.addEventListener("beforeinput", onBeforeInput);
  element.addEventListener("input", onInput);
  element.addEventListener("paste", onPaste);
  element.addEventListener("compositionstart", forget);
  element.addEventListener("compositionend", onCompositionEnd);
  attached.add(element);

  function assertAlive(): void {
    if (destroyed) {
      throw new EthiopicError("INVALID_VALUE", "This keyboard was destroyed; attach a new one");
    }
  }

  function settings(): KeyboardSettings {
    return Object.freeze({ enabled, layout, convertPaste });
  }

  function changed(): void {
    forget();
    emitter.emit("change", settings());
  }

  const controller: KeyboardController = {
    element,
    get destroyed() {
      return destroyed;
    },
    get enabled() {
      return enabled;
    },
    get layout() {
      return layout;
    },
    get convertPaste() {
      return convertPaste;
    },
    enable: () => controller.toggle(true),
    disable: () => controller.toggle(false),
    toggle(force) {
      assertAlive();
      if (force !== undefined && typeof force !== "boolean") {
        throw new ValidationError("Keyboard options", [
          { path: "enabled", message: `must be true or false, got ${describeValue(force)}` },
        ]);
      }
      const next = force ?? !enabled;
      if (next !== enabled) {
        enabled = next;
        changed();
      }
      return enabled;
    },
    setLayout(next) {
      assertAlive();
      layout = resolveLayout(next, registry);
      changed();
    },
    setConvertPaste(next) {
      assertAlive();
      if (typeof next !== "boolean") {
        throw new ValidationError("Keyboard options", [
          { path: "convertPaste", message: `must be true or false, got ${describeValue(next)}` },
        ]);
      }
      if (next !== convertPaste) {
        convertPaste = next;
        changed();
      }
    },
    reset: forget,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      element.removeEventListener("beforeinput", onBeforeInput);
      element.removeEventListener("input", onInput);
      element.removeEventListener("paste", onPaste);
      element.removeEventListener("compositionstart", forget);
      element.removeEventListener("compositionend", onCompositionEnd);
      attached.delete(element);
      emitter.clear();
      forget();
    },
    on: (type, listener) => emitter.on(type, listener),
  };
  return Object.freeze(controller);
}
