import { isHttpsUrl } from "@ethiopic/fonts";

export type Child = Node | string | number | null | undefined | false;

type Listeners = {
  [Type in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[Type]) => void;
};

export interface Props {
  readonly class?: string;
  readonly text?: string;
  /** Attributes; `false` and `undefined` leave one out, `true` sets it empty. */
  readonly attrs?: Readonly<Record<string, string | number | boolean | undefined>>;
  readonly on?: Listeners;
}

/**
 * Creates an element from text and nodes. There is deliberately no way to pass HTML: the
 * playground runs under Trusted Types, and the toolkit never builds markup from strings.
 */
export function h<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  props: Props = {},
  children: readonly Child[] = [],
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (props.class) element.className = props.class;
  if (props.text !== undefined) element.textContent = props.text;
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    // Inline styles and handlers are blocked by the Content Security Policy.
    if (name === "style" || name.toLowerCase().startsWith("on")) {
      throw new Error(`Set ${name} through the DOM, not as an attribute.`);
    }
    if (value === undefined || value === false) continue;
    element.setAttribute(name, value === true ? "" : String(value));
  }
  for (const [type, listener] of Object.entries(props.on ?? {})) {
    element.addEventListener(type, listener as EventListener);
  }
  append(element, children);
  return element;
}

/** Replaces an element's children, skipping empty ones. */
export function replace(parent: Element, children: readonly Child[]): void {
  parent.replaceChildren();
  append(parent, children);
}

export function append(parent: Element, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.append(typeof child === "number" ? String(child) : child);
  }
}

/** A link to an external page, or plain text when the URL isn't https: (font metadata is data). */
export function externalLink(url: string, text: string = url): HTMLElement {
  if (!isHttpsUrl(url)) return h("span", { text });
  return h("a", { text, attrs: { href: url, rel: "noopener noreferrer", target: "_blank" } });
}

/** Text for screen readers only. */
export function srOnly(text: string): HTMLElement {
  return h("span", { class: "sr-only", text });
}

let idCounter = 0;
export function uniqueId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}
