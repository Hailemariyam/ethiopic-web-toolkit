import type { ValidationIssue } from "@ethiopic/core";
import {
  codePointLength,
  describeValue,
  isPlainObject,
  joinPath,
  unknownKeyIssues,
  validateKeyboardLayout,
} from "@ethiopic/core";

/** Most rules a layout may have. The built-in Amharic layout has about 600. */
export const MAX_RULES = 20_000;
/** Longest `before` and `output`, in code points. */
export const MAX_RULE_TEXT = 16;

const RULE_KEYS = ["before", "key", "output", "stop"] as const;
const DEFINITION_KEYS = ["id", "name", "languages", "description", "verification", "rules"];

// Control characters (C0, DEL, C1) and unpaired surrogates have no place in typed text.
// eslint-disable-next-line no-control-regex
const UNTYPABLE = /[\u0000-\u001f\u007f-\u009f]|[\ud800-\udfff]/u;

function textIssues(value: unknown, path: string): ValidationIssue[] {
  if (typeof value !== "string") {
    return [{ path, message: `must be a string, got ${describeValue(value)}` }];
  }
  if (UNTYPABLE.test(value)) {
    return [{ path, message: "must not contain control characters or unpaired surrogates" }];
  }
  const length = codePointLength(value);
  return length > MAX_RULE_TEXT
    ? [{ path, message: `must be at most ${MAX_RULE_TEXT} characters long, got ${length}` }]
    : [];
}

function validateRule(rule: unknown, path: string): ValidationIssue[] {
  if (!isPlainObject(rule)) {
    return [{ path, message: `must be an object, got ${describeValue(rule)}` }];
  }
  const issues = unknownKeyIssues(rule, RULE_KEYS, path);
  if (typeof rule.key !== "string" || UNTYPABLE.test(rule.key) || codePointLength(rule.key) !== 1) {
    issues.push({
      path: joinPath(path, "key"),
      message: `must be one typed character, such as "a", got ${describeValue(rule.key)}`,
    });
  }
  if (rule.before !== undefined) {
    issues.push(...textIssues(rule.before, joinPath(path, "before")));
  }
  issues.push(...textIssues(rule.output, joinPath(path, "output")));
  if (rule.stop !== undefined && typeof rule.stop !== "boolean") {
    issues.push({ path: joinPath(path, "stop"), message: "must be true or false when given" });
  }
  return issues;
}

/**
 * Returns every problem with a rule-based layout definition; an empty list means it is valid.
 * Definitions are data: nothing in them is ever run, so a layout from an untrusted source can be
 * checked and used safely (SRS §15.4).
 */
export function validateRuleLayout(value: unknown): ValidationIssue[] {
  if (!isPlainObject(value)) {
    return [{ path: "", message: `must be an object, got ${describeValue(value)}` }];
  }
  const issues = [
    ...unknownKeyIssues(value, DEFINITION_KEYS),
    // The layout fields are checked as core checks every layout; `process` is ours to supply.
    ...validateKeyboardLayout({ ...value, process: () => undefined }),
  ];
  const rules = value.rules;
  if (!Array.isArray(rules) || rules.length === 0 || rules.length > MAX_RULES) {
    issues.push({ path: "rules", message: `must be an array of 1 to ${MAX_RULES} rules` });
    return issues;
  }
  const seen = new Map<string, number>();
  rules.forEach((rule: unknown, index) => {
    const path = joinPath("rules", index);
    const ruleIssues = validateRule(rule, path);
    issues.push(...ruleIssues);
    if (ruleIssues.length > 0 || !isPlainObject(rule)) return;
    const signature = `${(rule.before as string | undefined) ?? ""}\u0000${rule.key as string}`;
    const first = seen.get(signature);
    if (first === undefined) {
      seen.set(signature, index);
    } else {
      issues.push({
        path,
        message: `has the same before and key as rules[${first}]; give each combination once`,
      });
    }
  });
  return issues;
}
