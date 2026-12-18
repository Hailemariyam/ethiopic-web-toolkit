/**
 * A small fake of the DOM the keyboard adapter uses, enough to test its logic in Node. It acts
 * as browsers do in the cases the tests use and throws in the rest. How real browsers behave is
 * tested with Playwright in apps/playground.
 */

export interface FakeEventInit {
  readonly inputType?: string;
  readonly data?: string | null;
  readonly isComposing?: boolean;
  readonly cancelable?: boolean;
  readonly bubbles?: boolean;
  /** For paste events: the plain text on the clipboard, or null for no clipboard data. */
  readonly clipboardText?: string | null;
}

export class FakeEvent {
  readonly type: string;
  readonly inputType: string;
  readonly data: string | null;
  readonly isComposing: boolean;
  readonly cancelable: boolean;
  readonly clipboardData: { getData(format: string): string } | null;
  defaultPrevented = false;

  constructor(type: string, init: FakeEventInit = {}) {
    this.type = type;
    this.inputType = init.inputType ?? "";
    this.data = init.data ?? null;
    this.isComposing = init.isComposing ?? false;
    this.cancelable = init.cancelable ?? false;
    const text = init.clipboardText;
    this.clipboardData =
      text === undefined || text === null
        ? null
        : { getData: (format) => (format === "text/plain" ? text : "") };
  }

  preventDefault(): void {
    if (this.cancelable) this.defaultPrevented = true;
  }
}

type Listener = (event: FakeEvent) => void;

class FakeEventTarget {
  readonly listeners = new Map<string, Listener[]>();
  /** Every event dispatched here, in order. */
  readonly dispatched: FakeEvent[] = [];

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((existing) => existing !== listener),
    );
  }

  dispatchEvent(event: FakeEvent): boolean {
    this.dispatched.push(event);
    for (const listener of this.listeners.get(event.type) ?? []) listener(event);
    return !event.defaultPrevented;
  }

  listenerCount(): number {
    return [...this.listeners.values()].reduce((total, list) => total + list.length, 0);
  }

  /** The input events dispatched here. */
  inputEvents(): FakeEvent[] {
    return this.dispatched.filter((event) => event.type === "input");
  }
}

/** What `execCommand` does: edit as browsers do, return false, return true without editing, or throw. */
export type CommandBehaviour = "edit" | "refuse" | "ignore" | "throw";

interface Editable {
  runCommand(command: string, value: string): void;
}

export class FakeDocument {
  commandBehaviour: CommandBehaviour = "edit";
  /** Whether getSelection returns a selection. */
  hasSelection = true;
  readonly commands: string[] = [];
  focused: Editable | null = null;
  readonly selection = new FakeSelection();
  readonly defaultView: { InputEvent: typeof FakeEvent } | null = { InputEvent: FakeEvent };

  execCommand(command: string, _showUi = false, value = ""): boolean {
    this.commands.push(command);
    if (this.commandBehaviour === "throw") throw new Error("execCommand failed");
    if (this.commandBehaviour === "refuse" || !this.focused) return false;
    if (this.commandBehaviour === "edit") this.focused.runCommand(command, value);
    return true;
  }

  getSelection(): FakeSelection | null {
    return this.hasSelection ? this.selection : null;
  }

  createRange(): FakeRange {
    return new FakeRange();
  }

  createTextNode(data: string): FakeText {
    return new FakeText(data);
  }
}

/** Simulates the user's actions on an editable element, as a browser dispatches them. */
abstract class FakeEditableElement extends FakeEventTarget implements Editable {
  abstract readonly ownerDocument: FakeDocument;

  /** Replaces the selection with `text` as the browser does natively, then reports it. */
  protected abstract insertNatively(text: string, inputType: string): void;
  /** Deletes the selection, or one code point before the caret. */
  protected abstract deleteNatively(): void;

  runCommand(command: string, value: string): void {
    this.insertNatively(
      command === "delete" ? "" : value,
      command === "delete" ? "deleteContent" : "insertText",
    );
  }

  /** One keystroke that inserts `data`, normally one character. */
  key(data: string): void {
    const event = new FakeEvent("beforeinput", { inputType: "insertText", data, cancelable: true });
    if (this.dispatchEvent(event)) this.insertNatively(data, "insertText");
  }

  /** One keystroke per code point. */
  typeText(text: string): void {
    for (const character of text) this.key(character);
  }

  backspace(): void {
    const event = new FakeEvent("beforeinput", {
      inputType: "deleteContentBackward",
      cancelable: true,
    });
    if (this.dispatchEvent(event)) this.deleteNatively();
  }

  /**
   * The order Safari uses: the keystroke that commits a composition is reported after
   * compositionend, as an ordinary insertion.
   */
  composeLikeSafari(text: string): void {
    this.dispatchEvent(new FakeEvent("compositionstart", { data: "" }));
    this.dispatchEvent(new FakeEvent("compositionend", { data: text }));
    this.key(text);
  }

  /** An input method composing `text`, then committing it. */
  compose(text: string): void {
    this.dispatchEvent(new FakeEvent("compositionstart", { data: "" }));
    const event = new FakeEvent("beforeinput", {
      inputType: "insertCompositionText",
      data: text,
      isComposing: true,
    });
    this.dispatchEvent(event);
    this.insertNatively(text, "insertCompositionText");
    this.dispatchEvent(new FakeEvent("compositionend", { data: text }));
  }

  paste(clipboardText: string | null): void {
    const paste = new FakeEvent("paste", { clipboardText, cancelable: true });
    if (!this.dispatchEvent(paste) || clipboardText === null) return;
    const event = new FakeEvent("beforeinput", {
      inputType: "insertFromPaste",
      data: clipboardText,
      cancelable: true,
    });
    if (this.dispatchEvent(event)) this.insertNatively(clipboardText, "insertFromPaste");
  }
}

export class FakeField extends FakeEditableElement {
  readonly ownerDocument: FakeDocument;
  readonly localName: string;
  readonly type: string;
  value = "";
  selectionStart: number | null = 0;
  selectionEnd: number | null = 0;

  constructor(document: FakeDocument, localName = "textarea", type = "text") {
    super();
    this.ownerDocument = document;
    this.localName = localName;
    this.type = type;
    if (type === "email" || type === "number") this.selectionStart = this.selectionEnd = null;
    document.focused = this;
  }

  /** Sets the text and puts the caret (or selection) in it. */
  set(value: string, start = value.length, end = start): this {
    this.value = value;
    this.setSelectionRange(start, end);
    return this;
  }

  setSelectionRange(start: number, end: number): void {
    this.selectionStart = start;
    this.selectionEnd = end;
  }

  setRangeText(text: string, start: number, end: number, mode: string): void {
    if (mode !== "end") throw new Error("The fake supports only the end mode");
    this.value = this.value.slice(0, start) + text + this.value.slice(end);
    this.setSelectionRange(start + text.length, start + text.length);
  }

  protected insertNatively(text: string, inputType: string): void {
    const start = this.selectionStart ?? 0;
    this.setRangeText(text, start, this.selectionEnd ?? start, "end");
    this.dispatchEvent(new FakeEvent("input", { inputType, data: text }));
  }

  protected deleteNatively(): void {
    const end = this.selectionEnd ?? 0;
    let start = this.selectionStart ?? 0;
    if (start === end) start -= [...this.value.slice(0, start)].at(-1)?.length ?? 0;
    this.setRangeText("", start, end, "end");
    this.dispatchEvent(new FakeEvent("input", { inputType: "deleteContentBackward" }));
  }
}

export class FakeText {
  readonly nodeType = 3;
  readonly childNodes: never[] = [];
  data: string;
  parent: FakeContainer | null = null;

  constructor(data: string) {
    this.data = data;
  }
}

/** An element inside the editable element, such as a `<b>`; its content doesn't matter here. */
export class FakeChildElement {
  readonly nodeType = 1;
  readonly childNodes: never[] = [];
  parent: FakeContainer | null = null;
}

type FakeNode = FakeText | FakeChildElement | FakeEditable;
type FakeContainer = FakeEditable;

export class FakeRange {
  startContainer: FakeNode | null = null;
  startOffset = 0;
  endContainer: FakeNode | null = null;
  endOffset = 0;

  static at(node: FakeNode, offset: number, endNode = node, endOffset = offset): FakeRange {
    const range = new FakeRange();
    range.setStart(node, offset);
    range.setEnd(endNode, endOffset);
    return range;
  }

  get collapsed(): boolean {
    return this.startContainer === this.endContainer && this.startOffset === this.endOffset;
  }

  setStart(node: FakeNode, offset: number): void {
    this.startContainer = node;
    this.startOffset = offset;
  }

  setEnd(node: FakeNode, offset: number): void {
    this.endContainer = node;
    this.endOffset = offset;
  }

  collapse(toStart = false): void {
    if (toStart) this.setEnd(this.startContainer as FakeNode, this.startOffset);
    else this.setStart(this.endContainer as FakeNode, this.endOffset);
  }

  /** Supports ranges within one text node, and collapsed ranges anywhere. */
  deleteContents(): void {
    if (this.collapsed) return;
    const node = this.startContainer;
    if (!(node instanceof FakeText) || node !== this.endContainer) {
      throw new Error("The fake deletes only within one text node");
    }
    node.data = node.data.slice(0, this.startOffset) + node.data.slice(this.endOffset);
    this.collapse(true);
  }

  /** Inserts at the start, splitting a text node as the DOM does; the range then holds the node. */
  insertNode(inserted: FakeText): void {
    let parent: FakeContainer;
    let index: number;
    const start = this.startContainer;
    if (start instanceof FakeText) {
      parent = start.parent as FakeContainer;
      const tail = new FakeText(start.data.slice(this.startOffset));
      start.data = start.data.slice(0, this.startOffset);
      index = parent.childNodes.indexOf(start) + 1;
      parent.adopt(tail, index);
    } else {
      parent = start as FakeContainer;
      index = this.startOffset;
    }
    parent.adopt(inserted, index);
    this.setStart(parent, index);
    this.setEnd(parent, index + 1);
  }
}

export class FakeSelection {
  readonly ranges: FakeRange[] = [];

  get rangeCount(): number {
    return this.ranges.length;
  }

  getRangeAt(index: number): FakeRange {
    const range = this.ranges[index];
    if (!range) throw new Error("No range at that index");
    return range;
  }

  removeAllRanges(): void {
    this.ranges.length = 0;
  }

  addRange(range: FakeRange): void {
    this.ranges.push(range);
  }
}

export class FakeEditable extends FakeEditableElement {
  readonly ownerDocument: FakeDocument;
  readonly localName = "div";
  readonly nodeType = 1;
  readonly childNodes: (FakeText | FakeChildElement)[] = [];

  constructor(document: FakeDocument, ...children: (string | FakeChildElement)[]) {
    super();
    this.ownerDocument = document;
    for (const child of children) {
      this.adopt(typeof child === "string" ? new FakeText(child) : child, this.childNodes.length);
    }
    document.focused = this;
  }

  adopt(node: FakeText | FakeChildElement, index: number): void {
    node.parent = this;
    this.childNodes.splice(index, 0, node);
  }

  contains(node: unknown): boolean {
    return node === this || this.childNodes.some((child) => child === node);
  }

  get text(): string {
    return this.childNodes.map((node) => (node instanceof FakeText ? node.data : "[el]")).join("");
  }

  /** Puts the caret (or selection) at a place in the document. */
  select(node: FakeNode, offset: number, endNode = node, endOffset = offset): this {
    this.ownerDocument.selection.removeAllRanges();
    this.ownerDocument.selection.addRange(FakeRange.at(node, offset, endNode, endOffset));
    return this;
  }

  /** Supports a selection within one text node, or a caret between nodes. */
  protected insertNatively(text: string, inputType: string): void {
    // Without a selection the browser has nowhere to insert.
    if (this.ownerDocument.selection.rangeCount === 0) return;
    const range = this.ownerDocument.selection.getRangeAt(0);
    const node = range.startContainer;
    if (node instanceof FakeText && node === range.endContainer) {
      node.data = node.data.slice(0, range.startOffset) + text + node.data.slice(range.endOffset);
      this.select(node, range.startOffset + text.length);
    } else if (node === this && range.collapsed) {
      const created = new FakeText(text);
      this.adopt(created, range.startOffset);
      this.select(created, text.length);
    } else {
      throw new Error("The fake inserts only within one text node or between nodes");
    }
    this.dispatchEvent(new FakeEvent("input", { inputType, data: text }));
  }

  protected deleteNatively(): void {
    const range = this.ownerDocument.selection.getRangeAt(0);
    const node = range.startContainer;
    if (!(node instanceof FakeText) || !range.collapsed) {
      throw new Error("The fake deletes only at a caret in a text node");
    }
    const removed = [...node.data.slice(0, range.startOffset)].at(-1)?.length ?? 0;
    node.data =
      node.data.slice(0, range.startOffset - removed) + node.data.slice(range.startOffset);
    this.select(node, range.startOffset - removed);
    this.dispatchEvent(new FakeEvent("input", { inputType: "deleteContentBackward" }));
  }
}

/** The fakes as the DOM types the adapter takes. */
export function asElement(element: FakeField | FakeEditable): HTMLElement {
  return element as unknown as HTMLElement;
}
