import { EthiopicError } from "@ethiopic/core";

const PREFIX = /^[a-z][a-z0-9-]*$/i;
const LAYER = /^[a-z_][a-z0-9_-]*(?:\.[a-z_][a-z0-9_-]*)*$/i;
const MAX_SELECTOR_LENGTH = 200;

/**
 * Normalizes a custom property prefix: `""` stays empty, `eth` and `eth-` both become `eth-`.
 * Throws unless it is letters, digits and hyphens starting with a letter.
 */
export function normalizePrefix(prefix: string | undefined): string {
  if (prefix === undefined || prefix === "") return "";
  if (!PREFIX.test(prefix)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `The variable prefix must be letters, digits and hyphens starting with a letter, got ${JSON.stringify(prefix)}.`,
    );
  }
  return prefix.endsWith("-") ? prefix : `${prefix}-`;
}

/**
 * Checks a selector the stylesheet is scoped to. It is put into CSS as written, so anything
 * that could end the rule or open another (braces, semicolons, at-signs, comments, backslashes,
 * `<`, control characters) is refused, and so are top-level commas, because scoping prefixes the
 * selector and would only apply to the last one of a list (wrap a list in `:is()`).
 */
export function checkSelector(selector: string): string {
  const trimmed = selector.trim();
  // eslint-disable-next-line no-control-regex -- control characters are what this rejects
  const unsafe = /[{};@\\<\u0000-\u001f\u007f]|\/\*|\*\//.test(trimmed);
  let depth = 0;
  let topLevelComma = false;
  for (const character of trimmed) {
    if (character === "(") depth += 1;
    else if (character === ")") depth -= 1;
    else if (character === "," && depth === 0) topLevelComma = true;
    if (depth < 0) break;
  }
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_SELECTOR_LENGTH ||
    unsafe ||
    depth !== 0 ||
    topLevelComma
  ) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `The scope must be a single CSS selector of at most ${MAX_SELECTOR_LENGTH} characters without braces, semicolons, comments, "@", "<" or "\\" (wrap a list in :is()), got ${JSON.stringify(selector.slice(0, 60))}.`,
    );
  }
  return trimmed;
}

/** Checks a cascade layer name: dot-separated CSS identifiers such as `ethiopic.typography`. */
export function checkLayer(layer: string): string {
  if (!LAYER.test(layer)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `The layer must be a CSS layer name such as "typography" or "ethiopic.typography", got ${JSON.stringify(layer.slice(0, 60))}.`,
    );
  }
  return layer;
}

/** Formats a rule: one declaration per line. */
export function rule(
  selector: string,
  declarations: readonly (readonly [string, string])[],
): string {
  const body = declarations.map(([property, value]) => `  ${property}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}`;
}
