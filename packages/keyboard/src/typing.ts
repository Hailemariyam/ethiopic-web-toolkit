import type { KeyboardLayout, KeyboardModifiers, KeyboardState } from "@ethiopic/core";
import {
  EthiopicError,
  INITIAL_KEYBOARD_STATE,
  KEYBOARD_CONTEXT_LENGTH,
  toCodePoints,
} from "@ethiopic/core";

const NO_MODIFIERS: KeyboardModifiers = Object.freeze({
  shift: false,
  alt: false,
  ctrl: false,
  meta: false,
});

/** The combined effect of a run of keystrokes on the text before the caret. */
export interface TypedEdit {
  /** Whether the layout changed anything; if not, the keys' own text was inserted unchanged. */
  readonly handled: boolean;
  /** Code points of the original text, immediately before the caret, to remove. */
  readonly deleteBefore: number;
  /** Text to insert in their place. */
  readonly insert: string;
  /** The layout's state afterwards, for the next keystroke. */
  readonly state: KeyboardState;
}

/**
 * Types characters one by one into the text before the caret and returns the net edit. Each
 * code point of `keys` is one keystroke. The engine behind both `convertText` and live input.
 *
 * @param before Text before the caret. Only edits within it can be returned, so pass at least
 *   the last {@link KEYBOARD_CONTEXT_LENGTH} code points.
 * @throws EthiopicError (`INVALID_VALUE`) when the layout returns an impossible edit.
 */
export function typeKeys(
  layout: KeyboardLayout,
  before: string,
  keys: string,
  state: KeyboardState = INITIAL_KEYBOARD_STATE,
): TypedEdit {
  const text = toCodePoints(before);
  const original = text.length;
  // How much of the original text survives: everything after it is the insertion.
  let kept = original;
  let handled = false;
  let current = state;
  for (const key of keys) {
    const context = String.fromCodePoint(...text.slice(-KEYBOARD_CONTEXT_LENGTH));
    const result = layout.process(
      { key, modifiers: NO_MODIFIERS },
      { before: context, state: current },
    );
    current = result.state;
    if (!result.handled) {
      text.push(...toCodePoints(key));
      continue;
    }
    const available = Math.min(text.length, KEYBOARD_CONTEXT_LENGTH);
    if (
      !Number.isInteger(result.deleteBefore) ||
      result.deleteBefore < 0 ||
      result.deleteBefore > available ||
      typeof result.insert !== "string"
    ) {
      throw new EthiopicError(
        "INVALID_VALUE",
        `Keyboard layout "${layout.id}" returned an impossible edit for "${key}": delete ${String(result.deleteBefore)} of ${available} characters`,
      );
    }
    handled = true;
    text.splice(text.length - result.deleteBefore, result.deleteBefore);
    kept = Math.min(kept, text.length);
    text.push(...toCodePoints(result.insert));
  }
  return {
    handled,
    deleteBefore: original - kept,
    insert: String.fromCodePoint(...text.slice(kept)),
    state: current,
  };
}
