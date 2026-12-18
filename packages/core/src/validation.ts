import type { ValidationIssue } from "./errors.js";

/** True for `{}` literals and `Object.create(null)` objects; false for arrays, class instances and `null`. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** True for a string with at least one non-whitespace character. */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

const IDENTIFIER = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * True for a kebab-case identifier: lowercase ASCII letters and digits in groups joined by
 * single hyphens, such as `power-geez` or `sera-2`. Layout ids and other registry keys use it.
 */
export function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

/** True for a well-formed BCP 47 language tag (`am`, `am-ET`, `om-Ethi`), in any letter case. */
export function isLanguageTag(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}

/** True for a BCP 47 tag already in canonical form: `om-Ethi`, not `OM-ethi`. */
export function isCanonicalLanguageTag(value: unknown): value is string {
  return isLanguageTag(value) && Intl.getCanonicalLocales(value)[0] === value;
}

/**
 * Describes a value for an error message without calling into it: strings are quoted and
 * truncated, objects are named by type, so untrusted input can't inject a long message.
 */
export function describeValue(value: unknown): string {
  if (typeof value === "string") {
    const shown = value.length > 40 ? `${value.slice(0, 40)}…` : value;
    return JSON.stringify(shown);
  }
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  if (typeof value === "object") return "an object";
  if (typeof value === "function") return "a function";
  return String(value);
}

/** Joins a parent path and a key: `joinPath("keyboard", "layout")` → `keyboard.layout`. */
export function joinPath(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`;
  return parent ? `${parent}.${key}` : key;
}

/** Reports every own key of `value` that is not in `allowed`, which catches misspelled options. */
export function unknownKeyIssues(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path = "",
): ValidationIssue[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => ({
      path: joinPath(path, key),
      message: `is not a known option (expected one of: ${allowed.join(", ")})`,
    }));
}
