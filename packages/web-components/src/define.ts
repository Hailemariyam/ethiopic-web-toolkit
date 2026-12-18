import { EthiopicError } from "@ethiopic/core";
import type { EthiopicKeyboardElement } from "./keyboard-element.js";
import { createEthiopicKeyboardElement } from "./keyboard-element.js";

export interface DefineElementsOptions {
  /** The tag name for the keyboard element. Default `ethiopic-keyboard`. */
  readonly keyboard?: string;
  /** Where the elements are defined. Default: the window's `customElements`. */
  readonly registry?: CustomElementRegistry;
}

const defined = new WeakMap<
  CustomElementRegistry,
  Map<string, new () => EthiopicKeyboardElement>
>();

/**
 * Defines the toolkit's custom elements. Importing the package defines nothing, so call this
 * once in the browser before (or after) the elements appear in the page; calling it again does
 * nothing. Where custom elements don't exist (server rendering), it does nothing either.
 *
 * @example
 * import { defineEthiopicElements } from "@ethiopic/web-components";
 * defineEthiopicElements();
 * // <ethiopic-keyboard layout="amharic-mnemonic"><textarea lang="am"></textarea></ethiopic-keyboard>
 *
 * @throws EthiopicError (`INVALID_VALUE`) when another element already has the tag name.
 */
export function defineEthiopicElements(options: DefineElementsOptions = {}): void {
  const registry =
    options.registry ?? (globalThis as { customElements?: CustomElementRegistry }).customElements;
  if (registry === undefined) return;
  const name = options.keyboard ?? "ethiopic-keyboard";
  const ours = defined.get(registry) ?? new Map<string, new () => EthiopicKeyboardElement>();
  defined.set(registry, ours);
  const existing = registry.get(name);
  if (existing !== undefined) {
    if (existing === ours.get(name)) return;
    throw new EthiopicError(
      "INVALID_VALUE",
      `<${name}> is already defined by another script; pass defineEthiopicElements({ keyboard: "another-name" })`,
    );
  }
  const element = createEthiopicKeyboardElement();
  registry.define(name, element);
  ours.set(name, element);
}
