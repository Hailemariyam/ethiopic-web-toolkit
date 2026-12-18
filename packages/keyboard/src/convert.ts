import type { KeyboardLayout, Registry } from "@ethiopic/core";
import { resolveLayout } from "./layouts/registry.js";
import { typeKeys } from "./typing.js";

export interface ConvertOptions {
  /** The layout, by id or as an object. */
  readonly layout: string | KeyboardLayout;
  /** Where an id is looked up. Default: the shared registry with the built-in layouts. */
  readonly registry?: Registry<KeyboardLayout>;
}

/**
 * Converts text typed with a keyboard layout into Unicode Ethiopic, as if each character had
 * been typed in turn (SRS §7.5, mode B). Deterministic: the same text always gives the same
 * result. Characters the layout doesn't handle, Ethiopic included, are kept.
 *
 * @example convertText("selam", { layout: "amharic-mnemonic" }); // "ሰላም"
 * @throws EthiopicError (`UNKNOWN_ID`) for an unknown layout id.
 */
export function convertText(text: string, options: ConvertOptions): string {
  const layout = resolveLayout(options.layout, options.registry);
  return typeKeys(layout, "", text).insert;
}
