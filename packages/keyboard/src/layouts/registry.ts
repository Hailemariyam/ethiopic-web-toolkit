import type { KeyboardLayout, Registry } from "@ethiopic/core";
import { getLayoutRegistry, validateKeyboardLayout, ValidationError } from "@ethiopic/core";
import { createRuleLayout } from "../rules/layout.js";
import type { RuleLayout } from "../rules/types.js";
import { AMHARIC_MNEMONIC } from "./amharic-mnemonic.js";

let builtIns: readonly RuleLayout[] | undefined;

/**
 * The layouts this package ships. Built on first use, so importing the package costs nothing
 * until a layout is needed.
 */
export function getBuiltInLayouts(): readonly RuleLayout[] {
  builtIns ??= Object.freeze([createRuleLayout(AMHARIC_MNEMONIC)]);
  return builtIns;
}

/**
 * The shared layout registry from `@ethiopic/core`, with the built-in layouts registered. Register
 * custom layouts here to make them available by id everywhere, adapters included.
 */
export function getKeyboardLayouts(): Registry<KeyboardLayout> {
  const registry = getLayoutRegistry();
  for (const layout of getBuiltInLayouts()) {
    if (!registry.has(layout.id)) registry.register(layout);
  }
  return registry;
}

/**
 * A layout given by id (looked up in `registry`, by default the shared one) or as an object
 * (validated).
 *
 * @throws EthiopicError (`UNKNOWN_ID`) for an id nobody registered.
 * @throws ValidationError (`INVALID_VALUE`) for an invalid layout object.
 */
export function resolveLayout(
  layout: string | KeyboardLayout,
  registry: Registry<KeyboardLayout> = getKeyboardLayouts(),
): KeyboardLayout {
  if (typeof layout === "string") return registry.getOrThrow(layout);
  const issues = validateKeyboardLayout(layout);
  if (issues.length > 0) {
    throw new ValidationError(`Keyboard layout "${String(layout.id)}"`, issues);
  }
  return layout;
}
