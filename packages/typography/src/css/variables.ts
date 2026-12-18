import { createFontStack } from "@ethiopic/fonts";

import { assertResolved } from "../configuration/resolve.js";
import { FONT_SIZE_STEPS, formatNumber, HEADING_LEVELS } from "../tokens/scale.js";
import type { ResolvedScript, ResolvedTypography, Script, ScriptStyle } from "../types.js";
import { checkSelector, normalizePrefix, rule } from "./syntax.js";

/** Ethiopic first, as the SRS example lists them. */
export const SCRIPTS: readonly Script[] = Object.freeze(["ethiopic", "latin"]);

/** The other script: the one whose fonts come after this script's in its font stack. */
export function otherScript(script: Script): Script {
  return script === "ethiopic" ? "latin" : "ethiopic";
}

/**
 * The font stack for text in one script: its own families, then the other script's, then its
 * generic family. Text in the other script, such as an English abbreviation in Amharic or an
 * Amharic name in English, still gets one of the configured fonts instead of whatever the
 * system falls back to.
 *
 * @example fontStackFor(config, "ethiopic") // '"Noto Sans Ethiopic", "Kefa III", …, sans-serif'
 */
export function fontStackFor(config: ResolvedTypography, script: Script): string {
  assertResolved(config);
  const own = config[script];
  const other = config[otherScript(script)];
  return createFontStack([
    own.family,
    ...own.fallbacks,
    other.family,
    ...other.fallbacks,
    own.generic,
  ]);
}

/** The CSS of one script context, for canvas, SVG or inline styles. */
export function scriptStyle(config: ResolvedTypography, script: Script): ScriptStyle {
  const settings = config[script];
  return Object.freeze({
    script,
    fontFamily: fontStackFor(config, script),
    fontWeight: settings.weight,
    fontWeightBold: settings.boldWeight,
    lineHeight: settings.lineHeight,
    letterSpacing: settings.letterSpacing,
    wordSpacing: settings.wordSpacing,
    wordBreak: settings.wordBreak,
  });
}

/** Per-script variables, by name after `--{prefix}{script}-`. */
export const SCRIPT_VARIABLES: readonly (readonly [
  string,
  (settings: ResolvedScript, config: ResolvedTypography, script: Script) => string,
])[] = Object.freeze([
  ["font-family", (_settings, config, script) => fontStackFor(config, script)],
  ["font-weight", (settings) => String(settings.weight)],
  ["font-weight-bold", (settings) => String(settings.boldWeight)],
  ["line-height", (settings) => formatNumber(settings.lineHeight)],
  ["letter-spacing", (settings) => settings.letterSpacing],
  ["word-spacing", (settings) => settings.wordSpacing],
  ["word-break", (settings) => settings.wordBreak],
  ["font-synthesis-weight", (settings) => (settings.synthesis.weight ? "auto" : "none")],
  ["font-synthesis-style", (settings) => (settings.synthesis.style ? "auto" : "none")],
  ["heading-font-weight", (settings) => String(settings.headings.weight)],
  ["heading-line-height", (settings) => formatNumber(settings.headings.lineHeight)],
  ["underline-thickness", (settings) => settings.underline.thickness],
  ["underline-offset", (settings) => settings.underline.offset],
]);

export interface VariableOptions {
  /** Prepended to every name: `eth` gives `--eth-ethiopic-font-family`. Default none. */
  readonly prefix?: string;
}

/**
 * The typography as CSS custom properties, name to value, in output order: each per-script
 * property for Ethiopic then Latin (`--ethiopic-font-family`, `--latin-font-family`, …), then the
 * font size scale (`--font-size-base`, `--font-size-h1`, …) and `--measure` when set.
 */
export function createTypographyVariables(
  config: ResolvedTypography,
  options: VariableOptions = {},
): Readonly<Record<string, string>> {
  assertResolved(config);
  const prefix = normalizePrefix(options.prefix);
  const variables: Record<string, string> = {};
  for (const [name, value] of SCRIPT_VARIABLES) {
    for (const script of SCRIPTS) {
      variables[`--${prefix}${script}-${name}`] = value(config[script], config, script);
    }
  }
  for (const step of FONT_SIZE_STEPS) {
    variables[`--${prefix}font-size-${step}`] = config.fontSize.steps[step];
  }
  for (const level of HEADING_LEVELS) {
    variables[`--${prefix}font-size-${level}`] = config.fontSize.headings[level];
  }
  if (config.measure !== undefined) variables[`--${prefix}measure`] = `${config.measure}ch`;
  return Object.freeze(variables);
}

export interface CssVariablesOptions extends VariableOptions {
  /** Selector of the rule. Default `:root`. */
  readonly selector?: string;
}

/**
 * The variables as one CSS rule, as in the SRS example:
 *
 * ```css
 * :root {
 *   --ethiopic-font-family: "Noto Sans Ethiopic", …, sans-serif;
 *   --latin-font-family: "Inter", "Noto Sans Ethiopic", …, sans-serif;
 *   …
 * }
 * ```
 */
export function createTypographyCss(
  config: ResolvedTypography,
  options: CssVariablesOptions = {},
): string {
  const selector = checkSelector(options.selector ?? ":root");
  const variables = createTypographyVariables(config, options);
  return `${rule(selector, Object.entries(variables))}\n`;
}
