import { describeValue, isEthiopicCodePoint, isLanguageTag, ValidationError } from "@ethiopic/core";
import type { ValidationIssue } from "@ethiopic/core";
import { assertText, checkOptions } from "../internal.js";

/**
 * The script of a character or run, as far as an Ethiopic toolkit needs to know:
 *
 * - `ethiopic`: Script=Ethiopic.
 * - `latin`: Script=Latin.
 * - `other`: any other script, and unassigned or private use code points.
 * - `common`: shared by all scripts (spaces, digits, punctuation, symbols, emoji) or taking the
 *   script of the character before it (combining marks): Script=Common or Script=Inherited.
 */
export type ScriptName = "ethiopic" | "latin" | "other" | "common";

/** A script with letters of its own: every {@link ScriptName} but `common`. */
export type LetterScript = Exclude<ScriptName, "common">;

const LATIN = /^\p{Script=Latin}$/u;
const SHARED = /^[\p{Script=Common}\p{Script=Inherited}]$/u;

function scriptOf(character: string): ScriptName {
  if (isEthiopicCodePoint(character.codePointAt(0) as number)) return "ethiopic";
  if (LATIN.test(character)) return "latin";
  if (SHARED.test(character)) return "common";
  return "other";
}

/** A stretch of text in one script. */
export interface ScriptRun {
  readonly script: ScriptName;
  readonly text: string;
  /** Offset of the run in the original text, in UTF-16 code units (as `String.prototype.slice` counts). */
  readonly index: number;
  /** The language tag configured for the run's script, if any. */
  readonly lang?: string;
}

export interface ScriptRunOptions {
  /**
   * A BCP 47 language tag per script, copied onto the runs, for example
   * `{ ethiopic: "am", latin: "en" }` for Amharic text with English words. The text can't tell
   * which Ethiopic-script language it is in: that has to come from the page or the user.
   */
  readonly languages?: Readonly<Partial<Record<LetterScript, string>>>;
}

const LETTER_SCRIPTS: readonly LetterScript[] = ["ethiopic", "latin", "other"];

function checkLanguages(languages: unknown): string | undefined {
  if (typeof languages !== "object" || languages === null || Array.isArray(languages)) {
    return `must be an object, got ${describeValue(languages)}`;
  }
  return undefined;
}

function languageIssues(languages: Readonly<Record<string, unknown>>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [script, tag] of Object.entries(languages)) {
    if (!(LETTER_SCRIPTS as readonly string[]).includes(script)) {
      issues.push({
        path: `languages.${script}`,
        message: `is not a script (expected one of: ${LETTER_SCRIPTS.join(", ")})`,
      });
    } else if (tag !== undefined && !isLanguageTag(tag)) {
      issues.push({
        path: `languages.${script}`,
        message: `must be a BCP 47 language tag, got ${describeValue(tag)}`,
      });
    }
  }
  return issues;
}

/**
 * Splits `text` into runs of one script, for example to mark up the Ethiopic and Latin parts of
 * mixed text with their own `lang` (and so their own fonts and line breaking).
 *
 * Shared characters (spaces, digits, punctuation) join the run before them; at the start of the
 * text, the run after them. Text without letters of any script is one `common` run.
 *
 * @example
 * getScriptRuns("ሰላም hello!", { languages: { ethiopic: "am", latin: "en" } });
 * // [{ script: "ethiopic", text: "ሰላም ", index: 0, lang: "am" },
 * //  { script: "latin", text: "hello!", index: 4, lang: "en" }]
 */
export function getScriptRuns(text: string, options?: ScriptRunOptions): ScriptRun[] {
  assertText(text);
  checkOptions("Script run options", options, { languages: checkLanguages });
  const languages = options?.languages ?? {};
  const issues = languageIssues(languages);
  if (issues.length > 0) throw new ValidationError("Script run options", issues);

  const runs: { script: ScriptName; start: number; end: number }[] = [];
  let index = 0;
  for (const character of text) {
    const script = scriptOf(character);
    const current = runs[runs.length - 1];
    if (current === undefined) {
      runs.push({ script, start: index, end: index + character.length });
    } else if (script === "common" || script === current.script) {
      current.end += character.length;
    } else if (current.script === "common") {
      // Only shared characters so far: they belong to this first lettered run.
      current.script = script;
      current.end += character.length;
    } else {
      runs.push({ script, start: index, end: index + character.length });
    }
    index += character.length;
  }

  return runs.map(({ script, start, end }) => {
    const lang = script === "common" ? undefined : languages[script];
    return Object.freeze({
      script,
      text: text.slice(start, end),
      index: start,
      ...(lang === undefined ? {} : { lang }),
    });
  });
}

/** Counts of characters (code points) per script, from {@link analyzeScripts}. */
export interface ScriptAnalysis {
  readonly ethiopic: number;
  readonly latin: number;
  readonly other: number;
  readonly common: number;
  /** The lettered script with the most characters; `undefined` if none, or on a tie. */
  readonly dominant: LetterScript | undefined;
  /** Ethiopic characters as a share (0–1) of all lettered characters; 0 if there are none. */
  readonly ethiopicRatio: number;
}

/**
 * Counts the characters of each script in `text`. A quick way to tell Ethiopic text from Latin
 * text, or to find mostly-Ethiopic content in mixed data.
 *
 * @example
 * analyzeScripts("ሰላም hi");
 * // { ethiopic: 3, latin: 2, other: 0, common: 1, dominant: "ethiopic", ethiopicRatio: 0.6 }
 */
export function analyzeScripts(text: string): ScriptAnalysis {
  assertText(text);
  const counts: Record<ScriptName, number> = { ethiopic: 0, latin: 0, other: 0, common: 0 };
  for (const character of text) counts[scriptOf(character)]++;
  const lettered = counts.ethiopic + counts.latin + counts.other;
  const highest = Math.max(counts.ethiopic, counts.latin, counts.other);
  const leaders = LETTER_SCRIPTS.filter((script) => counts[script] === highest);
  return Object.freeze({
    ...counts,
    dominant: highest > 0 && leaders.length === 1 ? leaders[0] : undefined,
    ethiopicRatio: lettered === 0 ? 0 : counts.ethiopic / lettered,
  });
}
