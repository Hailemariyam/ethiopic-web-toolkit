import type { ValidationIssue } from "@ethiopic/core";
import {
  describeValue,
  isLanguageTag,
  isNonEmptyString,
  isPlainObject,
  joinPath,
  unknownKeyIssues,
} from "@ethiopic/core";

import { isSpacingValue, isUnderlineValue } from "../tokens/lengths.js";
import { isFontWeight } from "../tokens/weights.js";
import type { GenericFamily } from "../types.js";

export const GENERIC_FAMILIES: readonly GenericFamily[] = Object.freeze([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
]);

const SCRIPT_KEYS = [
  "family",
  "fallbacks",
  "generic",
  "weight",
  "boldWeight",
  "lineHeight",
  "letterSpacing",
  "wordSpacing",
  "wordBreak",
  "emphasis",
  "synthesis",
  "underline",
  "headings",
] as const;

const OPTION_KEYS = [
  "preset",
  "ethiopic",
  "latin",
  "lineHeight",
  "letterSpacing",
  "wordSpacing",
  "fontSize",
  "headings",
  "textAlign",
  "measure",
  "tabularNumbers",
  "kerning",
  "languages",
] as const;

/** The top-level options that may also be given per script, inside `ethiopic` and `latin`. */
export const SCRIPT_VALUE_KEYS = ["lineHeight", "letterSpacing", "wordSpacing"] as const;

const MAX_FAMILY_LENGTH = 200;
const MAX_FALLBACKS = 20;

type Issues = ValidationIssue[];

function oneOf(
  issues: Issues,
  path: string,
  value: unknown,
  allowed: readonly (string | boolean)[],
): void {
  if (value !== undefined && !allowed.includes(value as string)) {
    issues.push({
      path,
      message: `must be one of ${allowed.map((entry) => JSON.stringify(entry)).join(", ")}, got ${describeValue(value)}`,
    });
  }
}

function range(issues: Issues, path: string, value: unknown, min: number, max: number): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    issues.push({
      path,
      message: `must be a number from ${min} to ${max}, got ${describeValue(value)}`,
    });
  }
}

function weight(issues: Issues, path: string, value: unknown): void {
  if (value !== undefined && !isFontWeight(value)) {
    issues.push({
      path,
      message: `must be a font weight from 1 to 1000, got ${describeValue(value)}`,
    });
  }
}

function spacing(issues: Issues, path: string, value: unknown): void {
  if (value !== undefined && !isSpacingValue(value)) {
    issues.push({
      path,
      message: `must be a number (em), "normal" or a length in em, rem, px, ch or ex, got ${describeValue(value)}`,
    });
  }
}

// eslint-disable-next-line no-control-regex -- control characters are what this rejects
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function familyName(issues: Issues, path: string, value: unknown): void {
  if (
    !isNonEmptyString(value) ||
    value.length > MAX_FAMILY_LENGTH ||
    CONTROL_CHARACTERS.test(value)
  ) {
    issues.push({
      path,
      message: `must be a font family name: non-empty, at most ${MAX_FAMILY_LENGTH} characters, no control characters; got ${describeValue(value)}`,
    });
  }
}

function object(issues: Issues, path: string, value: unknown): value is Record<string, unknown> {
  if (isPlainObject(value)) return true;
  issues.push({ path, message: `must be an object, got ${describeValue(value)}` });
  return false;
}

function validateScript(issues: Issues, path: string, value: unknown): void {
  if (value === undefined || !object(issues, path, value)) return;
  issues.push(...unknownKeyIssues(value, SCRIPT_KEYS, path));

  if (value.family !== undefined) familyName(issues, joinPath(path, "family"), value.family);
  if (value.fallbacks !== undefined) {
    const fallbacksPath = joinPath(path, "fallbacks");
    if (!Array.isArray(value.fallbacks) || value.fallbacks.length > MAX_FALLBACKS) {
      issues.push({
        path: fallbacksPath,
        message: `must be an array of at most ${MAX_FALLBACKS} family names, got ${describeValue(value.fallbacks)}`,
      });
    } else {
      value.fallbacks.forEach((name, index) => {
        familyName(issues, joinPath(fallbacksPath, index), name);
      });
    }
  }
  oneOf(issues, joinPath(path, "generic"), value.generic, GENERIC_FAMILIES);
  weight(issues, joinPath(path, "weight"), value.weight);
  weight(issues, joinPath(path, "boldWeight"), value.boldWeight);
  range(issues, joinPath(path, "lineHeight"), value.lineHeight, 1, 3);
  spacing(issues, joinPath(path, "letterSpacing"), value.letterSpacing);
  spacing(issues, joinPath(path, "wordSpacing"), value.wordSpacing);
  oneOf(issues, joinPath(path, "wordBreak"), value.wordBreak, ["normal", "break-all"]);
  oneOf(issues, joinPath(path, "emphasis"), value.emphasis, ["italic", "bold", "underline"]);

  if (value.synthesis !== undefined) {
    const synthesisPath = joinPath(path, "synthesis");
    if (object(issues, synthesisPath, value.synthesis)) {
      issues.push(...unknownKeyIssues(value.synthesis, ["weight", "style"], synthesisPath));
      oneOf(issues, joinPath(synthesisPath, "weight"), value.synthesis.weight, [true, false]);
      oneOf(issues, joinPath(synthesisPath, "style"), value.synthesis.style, [true, false]);
    }
  }
  if (value.underline !== undefined) {
    const underlinePath = joinPath(path, "underline");
    if (object(issues, underlinePath, value.underline)) {
      issues.push(...unknownKeyIssues(value.underline, ["thickness", "offset"], underlinePath));
      const { thickness, offset } = value.underline;
      if (thickness !== undefined && !isUnderlineValue(thickness, true)) {
        issues.push({
          path: joinPath(underlinePath, "thickness"),
          message: `must be "auto", "from-font" or a non-negative length, got ${describeValue(thickness)}`,
        });
      }
      if (offset !== undefined && !isUnderlineValue(offset, false)) {
        issues.push({
          path: joinPath(underlinePath, "offset"),
          message: `must be "auto" or a length, got ${describeValue(offset)}`,
        });
      }
    }
  }
  if (value.headings !== undefined) {
    const headingsPath = joinPath(path, "headings");
    if (object(issues, headingsPath, value.headings)) {
      issues.push(...unknownKeyIssues(value.headings, ["weight", "lineHeight"], headingsPath));
      weight(issues, joinPath(headingsPath, "weight"), value.headings.weight);
      range(issues, joinPath(headingsPath, "lineHeight"), value.headings.lineHeight, 1, 3);
    }
  }
}

function validateScriptValue(
  issues: Issues,
  options: Record<string, unknown>,
  key: (typeof SCRIPT_VALUE_KEYS)[number],
): void {
  const value = options[key];
  if (value === undefined) return;
  const check =
    key === "lineHeight"
      ? (path: string, entry: unknown) => {
          range(issues, path, entry, 1, 3);
        }
      : (path: string, entry: unknown) => {
          spacing(issues, path, entry);
        };

  if (!isPlainObject(value)) {
    check(key, value);
    return;
  }
  issues.push(...unknownKeyIssues(value, ["ethiopic", "latin"], key));
  for (const script of ["ethiopic", "latin"] as const) {
    if (value[script] === undefined) continue;
    check(joinPath(key, script), value[script]);
    // The same setting twice for one script would make one of them silently lose.
    const block = options[script];
    if (isPlainObject(block) && block[key] !== undefined) {
      issues.push({
        path: joinPath(key, script),
        message: `is also given as ${script}.${key}; give it once`,
      });
    }
  }
}

/**
 * Returns every problem with typography options; an empty list means they are valid. With
 * `preset: true`, checks a preset's options, which may not name a preset or languages.
 */
export function validateTypographyOptions(
  value: unknown,
  { preset = false }: { readonly preset?: boolean } = {},
): ValidationIssue[] {
  const issues: Issues = [];
  if (!object(issues, "", value)) return issues;
  const allowed = preset
    ? OPTION_KEYS.filter((key) => key !== "preset" && key !== "languages")
    : OPTION_KEYS;
  issues.push(...unknownKeyIssues(value, allowed));

  if (value.preset !== undefined && !isNonEmptyString(value.preset)) {
    issues.push({
      path: "preset",
      message: `must be a preset id, got ${describeValue(value.preset)}`,
    });
  }
  validateScript(issues, "ethiopic", value.ethiopic);
  validateScript(issues, "latin", value.latin);

  for (const key of SCRIPT_VALUE_KEYS) {
    if (typeof value[key] === "number" || typeof value[key] === "string") {
      // A single value for both scripts conflicts with a per-script one.
      for (const script of ["ethiopic", "latin"] as const) {
        const block = value[script];
        if (isPlainObject(block) && block[key] !== undefined) {
          issues.push({ path: key, message: `is also given as ${script}.${key}; give it once` });
        }
      }
    }
    validateScriptValue(issues, value, key);
  }

  if (value.fontSize !== undefined && object(issues, "fontSize", value.fontSize)) {
    issues.push(...unknownKeyIssues(value.fontSize, ["base", "ratio"], "fontSize"));
    range(issues, "fontSize.base", value.fontSize.base, 0.5, 4);
    range(issues, "fontSize.ratio", value.fontSize.ratio, 1, 2);
  }
  if (value.headings !== undefined && object(issues, "headings", value.headings)) {
    issues.push(...unknownKeyIssues(value.headings, ["titleAlign"], "headings"));
    oneOf(issues, "headings.titleAlign", value.headings.titleAlign, ["start", "center"]);
  }
  oneOf(issues, "textAlign", value.textAlign, ["start", "end", "center", "justify"]);
  if (value.measure !== undefined && !Number.isInteger(value.measure)) {
    issues.push({
      path: "measure",
      message: `must be a whole number of characters, got ${describeValue(value.measure)}`,
    });
  } else {
    range(issues, "measure", value.measure, 20, 120);
  }
  oneOf(issues, "tabularNumbers", value.tabularNumbers, ["none", "tables", "all"]);
  oneOf(issues, "kerning", value.kerning, ["auto", "normal", "none"]);

  if (value.languages !== undefined) {
    if (!Array.isArray(value.languages)) {
      issues.push({
        path: "languages",
        message: `must be an array of BCP 47 tags, got ${describeValue(value.languages)}`,
      });
    } else {
      value.languages.forEach((tag, index) => {
        if (!isLanguageTag(tag)) {
          issues.push({
            path: joinPath("languages", index),
            message: `must be a BCP 47 language tag such as "am" or "om-Ethi", got ${describeValue(tag)}`,
          });
        }
      });
    }
  }
  return issues;
}
