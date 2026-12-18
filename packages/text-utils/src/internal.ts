import type { ValidationIssue } from "@ethiopic/core";
import {
  describeValue,
  EthiopicError,
  isCodePoint,
  isPlainObject,
  unknownKeyIssues,
  ValidationError,
} from "@ethiopic/core";

/** Throws unless `value` is a string. Every function that takes text calls this first. */
export function assertText(value: unknown, name = "text"): asserts value is string {
  if (typeof value !== "string") {
    throw new EthiopicError(
      "INVALID_VALUE",
      `${name} must be a string, got ${describeValue(value)}.`,
    );
  }
}

/**
 * The code point of a one-character string or a code point number; `undefined` for anything
 * else, including strings of more or fewer than one code point.
 */
export function toCodePoint(character: string | number): number | undefined {
  if (typeof character === "number") return isCodePoint(character) ? character : undefined;
  if (typeof character !== "string" || character === "") return undefined;
  const codePoint = character.codePointAt(0) as number;
  return character.length === (codePoint > 0xffff ? 2 : 1) ? codePoint : undefined;
}

/** A check for one option: returns a message when the value is wrong. */
export type OptionCheck = (value: unknown) => string | undefined;

export const booleanOption: OptionCheck = (value) =>
  typeof value === "boolean" ? undefined : `must be true or false, got ${describeValue(value)}`;

export function oneOfOption(allowed: readonly string[]): OptionCheck {
  return (value) =>
    typeof value === "string" && allowed.includes(value)
      ? undefined
      : `must be one of ${allowed.map((entry) => JSON.stringify(entry)).join(", ")}, got ${describeValue(value)}`;
}

export const stringOption: OptionCheck = (value) =>
  typeof value === "string" ? undefined : `must be a string, got ${describeValue(value)}`;

/**
 * Validates an options object against `checks`. `undefined` options and `undefined` values are
 * allowed (they mean "use the default").
 *
 * @throws ValidationError listing every problem.
 */
export function checkOptions(
  subject: string,
  options: unknown,
  checks: Readonly<Record<string, OptionCheck>>,
): void {
  if (options === undefined) return;
  if (!isPlainObject(options)) {
    throw new ValidationError(subject, [
      { path: "", message: `must be an object, got ${describeValue(options)}` },
    ]);
  }
  const issues: ValidationIssue[] = unknownKeyIssues(options, Object.keys(checks));
  for (const [key, check] of Object.entries(checks)) {
    const value = options[key];
    if (value === undefined) continue;
    const message = check(value);
    if (message !== undefined) issues.push({ path: key, message });
  }
  if (issues.length > 0) throw new ValidationError(subject, issues);
}
