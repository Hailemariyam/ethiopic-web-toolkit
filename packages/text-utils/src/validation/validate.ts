import {
  formatCodePoint,
  getEthiopicBlock,
  isEthiopicCodePoint,
  UNICODE_VERSION,
} from "@ethiopic/core";
import { assertText } from "../internal.js";

/**
 * What {@link validateEthiopicText} can report:
 *
 * - `lone-surrogate` (error): half of a UTF-16 surrogate pair. Not a character; often the result
 *   of cutting text between the two halves of an astral character such as 𞟠.
 * - `noncharacter` (error): U+FDD0–U+FDEF or a code point ending in FFFE or FFFF, reserved for
 *   internal use and not for interchange.
 * - `unassigned-ethiopic` (warning): a code point inside an Ethiopic block that is unassigned in
 *   the Unicode version the toolkit follows, such as U+1249.
 * - `private-use` (warning): a private use code point. It has no standard meaning, so the text
 *   depends on one particular font or system to display.
 * - `control` (warning): a control character other than tab, line feed and carriage return.
 * - `defective-combining-sequence` (warning): a combining mark with no base character before it
 *   (Unicode definition D57), for example at the very start of the text or after a line break.
 * - `split-full-stop` (info): two wordspaces (፡፡) standing for a full stop (።). Valid, but
 *   `repairFullStops` can replace them.
 */
export type TextIssueCode =
  | "lone-surrogate"
  | "noncharacter"
  | "unassigned-ethiopic"
  | "private-use"
  | "control"
  | "defective-combining-sequence"
  | "split-full-stop";

export type TextIssueSeverity = "error" | "warning" | "info";

/** One problem found in text. */
export interface TextIssue {
  readonly code: TextIssueCode;
  readonly severity: TextIssueSeverity;
  /** Offset in the text, in UTF-16 code units (as `String.prototype.slice` counts). */
  readonly index: number;
  /** Length of the problem in UTF-16 code units. */
  readonly length: number;
  /** The code point at `index`. */
  readonly codePoint: number;
  readonly message: string;
}

const SEVERITY: Readonly<Record<TextIssueCode, TextIssueSeverity>> = {
  "lone-surrogate": "error",
  noncharacter: "error",
  "unassigned-ethiopic": "warning",
  "private-use": "warning",
  control: "warning",
  "defective-combining-sequence": "warning",
  "split-full-stop": "info",
};

const MARK = /^\p{M}$/u;
/** Graphic characters (Unicode D50): letters, marks, numbers, punctuation, symbols, spaces. */
const GRAPHIC = /^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}]$/u;
const PRIVATE_USE = /^\p{Co}$/u;
const CONTROL = /^\p{Cc}$/u;
const ALLOWED_CONTROLS = new Set([0x09, 0x0a, 0x0d]);

function isNoncharacter(codePoint: number): boolean {
  return (codePoint >= 0xfdd0 && codePoint <= 0xfdef) || (codePoint & 0xfffe) === 0xfffe;
}

function classify(character: string, codePoint: number): TextIssueCode | undefined {
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) return "lone-surrogate";
  if (isNoncharacter(codePoint)) return "noncharacter";
  if (getEthiopicBlock(codePoint) && !isEthiopicCodePoint(codePoint)) return "unassigned-ethiopic";
  if (PRIVATE_USE.test(character)) return "private-use";
  if (CONTROL.test(character) && !ALLOWED_CONTROLS.has(codePoint)) return "control";
  return undefined;
}

const MESSAGES: Readonly<Record<TextIssueCode, (code: string) => string>> = {
  "lone-surrogate": (code) => `${code} is half of a surrogate pair, not a character.`,
  noncharacter: (code) => `${code} is a noncharacter, not meant for interchange.`,
  "unassigned-ethiopic": (code) =>
    `${code} is in an Ethiopic block but unassigned in Unicode ${UNICODE_VERSION}.`,
  "private-use": (code) =>
    `${code} is a private use character: only a particular font or system gives it a meaning.`,
  control: (code) => `${code} is a control character.`,
  "defective-combining-sequence": (code) =>
    `${code} is a combining mark with no base character to attach to.`,
  "split-full-stop": () => "Two wordspaces (፡፡) stand for a full stop (።).",
};

function issue(code: TextIssueCode, index: number, length: number, codePoint: number): TextIssue {
  return Object.freeze({
    code,
    severity: SEVERITY[code],
    index,
    length,
    codePoint,
    message: MESSAGES[code](formatCodePoint(codePoint)),
  });
}

/**
 * Checks text for characters that can't be stored or displayed reliably, and for marks without
 * a base. It never changes the text; see `normalizeEthiopic` and `repairFullStops` for fixes.
 *
 * @returns Every issue found, in text order. An empty array means nothing to report.
 *
 * @example
 * validateEthiopicText("ሰላም቉");
 * // [{ code: "unassigned-ethiopic", severity: "warning", index: 3, length: 1, codePoint: 0x1249, ... }]
 */
export function validateEthiopicText(text: string): TextIssue[] {
  assertText(text);
  const issues: TextIssue[] = [];
  let index = 0;
  // Whether a base character (or a mark on one) came before: a mark then has something to attach to.
  let hasBase = false;
  let wordspaces = 0;
  const flushWordspaces = (end: number): void => {
    if (wordspaces === 2) issues.push(issue("split-full-stop", end - 2, 2, 0x1361));
    wordspaces = 0;
  };

  for (const character of text) {
    const codePoint = character.codePointAt(0) as number;
    if (codePoint === 0x1361) {
      wordspaces++;
    } else {
      flushWordspaces(index);
    }
    const code = classify(character, codePoint);
    if (code !== undefined) issues.push(issue(code, index, character.length, codePoint));
    if (MARK.test(character)) {
      if (!hasBase)
        issues.push(issue("defective-combining-sequence", index, character.length, codePoint));
    } else {
      hasBase = GRAPHIC.test(character);
    }
    index += character.length;
  }
  flushWordspaces(index);
  return issues;
}
