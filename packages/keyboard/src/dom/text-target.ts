import { KEYBOARD_CONTEXT_LENGTH, toCodePoints } from "@ethiopic/core";

const TEXT_NODE = 3;

/** The selection in an editable element at one moment, with the text just before it. */
export interface Caret {
  /** Up to {@link KEYBOARD_CONTEXT_LENGTH} code points immediately before the selection. */
  readonly before: string;
  readonly startNode: Node;
  /** In code units, as the DOM counts. */
  readonly startOffset: number;
  readonly endNode: Node;
  readonly endOffset: number;
}

/** Reads and edits the text of one kind of editable element. */
export interface TextTarget {
  /** The current selection, or null when the element has none that can be used. */
  read(): Caret | null;
  /**
   * Replaces the selection, and `deleteBefore` code points before it, with `text`, as typing
   * would: through the browser's editing command, so that undo and framework bindings work,
   * or by editing directly when the command does nothing.
   */
  replace(caret: Caret, deleteBefore: number, text: string): void;
}

/** Whether two carets are at the same place with the same text before them. */
export function sameCaret(a: Caret, b: Caret): boolean {
  return (
    a.before === b.before &&
    a.startNode === b.startNode &&
    a.startOffset === b.startOffset &&
    a.endNode === b.endNode &&
    a.endOffset === b.endOffset
  );
}

/** The last {@link KEYBOARD_CONTEXT_LENGTH} code points of `text` before `end`, read cheaply. */
function contextBefore(text: string, end: number): string {
  // Two code units per code point at most, and one more in case the window starts mid-pair.
  let start = Math.max(0, end - 2 * KEYBOARD_CONTEXT_LENGTH - 1);
  const unit = text.charCodeAt(start);
  if (start > 0 && unit >= 0xdc00 && unit <= 0xdfff) start += 1;
  const points = toCodePoints(text.slice(start, end));
  return String.fromCodePoint(...points.slice(-KEYBOARD_CONTEXT_LENGTH));
}

/** The length in code units of the last `count` code points of `text`. */
function unitLength(text: string, count: number): number {
  if (count === 0) return 0;
  const points = toCodePoints(text);
  return String.fromCodePoint(...points.slice(points.length - count)).length;
}

/**
 * Runs the browser's own editing command on the current selection. `execCommand` is deprecated,
 * but it is still the only way to edit that browsers record in their undo history and report as
 * ordinary typing, and every supported browser implements `insertText` and `delete`.
 */
function runCommand(element: HTMLElement, text: string): boolean {
  const document = element.ownerDocument;
  try {
    return text === ""
      ? document.execCommand("delete")
      : document.execCommand("insertText", false, text);
  } catch {
    return false;
  }
}

/** Tells listeners, frameworks included, about a direct edit, as the browser would have. */
function dispatchInput(element: HTMLElement, text: string): void {
  const view = element.ownerDocument.defaultView;
  if (!view) return;
  const inputType = text === "" ? "deleteContent" : "insertText";
  element.dispatchEvent(new view.InputEvent("input", { bubbles: true, inputType, data: text }));
}

/** The target for an `<input>` or `<textarea>`. */
export function createFieldTarget(field: HTMLInputElement | HTMLTextAreaElement): TextTarget {
  return {
    read() {
      const { selectionStart: start, selectionEnd: end } = field;
      // Inputs without text selection (type="email", "number"…) report null.
      if (start === null || end === null) return null;
      return {
        before: contextBefore(field.value, start),
        startNode: field,
        startOffset: start,
        endNode: field,
        endOffset: end,
      };
    },
    replace(caret, deleteBefore, text) {
      const start = caret.startOffset - unitLength(caret.before, deleteBefore);
      const end = caret.endOffset;
      if (start === end && text === "") return;
      const original = field.value;
      field.setSelectionRange(start, end);
      if (runCommand(field, text) && field.value !== original) return;
      field.setRangeText(text, start, end, "end");
      dispatchInput(field, text);
    },
  };
}

/**
 * The target for a contenteditable element. The text before the caret is read from the text
 * node the caret is in, so composition doesn't continue across formatting boundaries.
 */
export function createEditableTarget(element: HTMLElement): TextTarget {
  const document = element.ownerDocument;
  return {
    read() {
      const selection = document.getSelection();
      if (!selection || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
        return null;
      }
      let node = range.startContainer;
      let offset = range.startOffset;
      // A caret between nodes continues the text node before it, where typing would go.
      if (node.nodeType !== TEXT_NODE) {
        const previous = node.childNodes[offset - 1];
        if (previous?.nodeType === TEXT_NODE) {
          node = previous;
          offset = (previous as Text).data.length;
        }
      }
      const collapsed = range.collapsed;
      return {
        before: node.nodeType === TEXT_NODE ? contextBefore((node as Text).data, offset) : "",
        startNode: node,
        startOffset: offset,
        endNode: collapsed ? node : range.endContainer,
        endOffset: collapsed ? offset : range.endOffset,
      };
    },
    replace(caret, deleteBefore, text) {
      const range = document.createRange();
      range.setStart(caret.startNode, caret.startOffset - unitLength(caret.before, deleteBefore));
      range.setEnd(caret.endNode, caret.endOffset);
      if (range.collapsed && text === "") return;
      const selection = document.getSelection();
      if (!selection) return;
      selection.removeAllRanges();
      selection.addRange(range);
      if (runCommand(element, text)) return;
      range.deleteContents();
      if (text !== "") range.insertNode(document.createTextNode(text));
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      dispatchInput(element, text);
    },
  };
}
