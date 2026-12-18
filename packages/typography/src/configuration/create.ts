import type { Registry } from "@ethiopic/core";
import { ValidationError } from "@ethiopic/core";

import type { CssVariablesOptions, VariableOptions } from "../css/variables.js";
import {
  createTypographyCss,
  createTypographyVariables,
  fontStackFor,
  scriptStyle,
} from "../css/variables.js";
import type { StylesheetOptions } from "../css/stylesheet.js";
import { createTypographyStylesheet } from "../css/stylesheet.js";
import { DEFAULT_PRESET_OPTIONS } from "../presets/presets.js";
import { getPresetRegistry } from "../presets/registry.js";
import type {
  ResolvedTypography,
  Script,
  ScriptStyle,
  TypographyOptions,
  TypographyPreset,
} from "../types.js";
import { defaultEthiopicLanguages, scriptForLanguage } from "./languages.js";
import { resolveTypography, typographyWarnings } from "./resolve.js";
import { validateTypographyOptions } from "./validate.js";

/** The preset used when none is named. */
export const DEFAULT_PRESET = "general-web";

/** A typography configuration and what can be generated from it. */
export interface Typography {
  /** Every setting, filled in from the preset and written as CSS values. Frozen. */
  readonly config: ResolvedTypography;
  /** Settings that are valid but may not render as intended, for logs and dev tools. */
  readonly warnings: readonly string[];
  /** CSS custom properties, name to value. */
  variables(options?: VariableOptions): Readonly<Record<string, string>>;
  /** The variables as one rule: `:root { --ethiopic-font-family: …; }`. */
  toCss(options?: CssVariablesOptions): string;
  /** The variables and the rules that apply them by language. */
  toStylesheet(options?: StylesheetOptions): string;
  /** Which settings text in a language gets: `scriptFor("am")` → `"ethiopic"`. */
  scriptFor(languageTag: string): Script;
  /** The CSS of one script context. */
  styleFor(script: Script): ScriptStyle;
  /** The CSS for text in a language: `styleForLanguage("am-ET")`. */
  styleForLanguage(languageTag: string): ScriptStyle;
  /** The font stack of one script context. */
  fontStack(script: Script): string;
}

export interface CreateTypographyContext {
  /** Where `options.preset` is looked up. Default: the shared preset registry. */
  readonly presets?: Registry<TypographyPreset>;
}

/**
 * Creates a typography configuration from a preset (default `general-web`) and the options
 * given, which win over the preset's. Throws a `ValidationError` listing every invalid option,
 * and an `EthiopicError` with code `UNKNOWN_ID` for an unknown preset.
 *
 * @example
 * const typography = createTypography({
 *   latin: { family: "Inter", weight: 400 },
 *   ethiopic: { family: "Noto Sans Ethiopic", weight: 400 },
 *   lineHeight: { ethiopic: 1.8, latin: 1.5 },
 * });
 * typography.toCss(); // ":root { --ethiopic-font-family: …"
 */
export function createTypography(
  options: TypographyOptions = {},
  context: CreateTypographyContext = {},
): Typography {
  const issues = validateTypographyOptions(options);
  if (issues.length > 0) throw new ValidationError("Typography options", issues);

  const { preset: presetId = DEFAULT_PRESET, languages, ...overrides } = options;
  const preset = (context.presets ?? getPresetRegistry()).getOrThrow(presetId);
  const config = resolveTypography(
    preset.id,
    [DEFAULT_PRESET_OPTIONS, preset.options, overrides],
    languages ?? defaultEthiopicLanguages(),
  );

  const typography: Typography = {
    config,
    warnings: Object.freeze(typographyWarnings(config)),
    variables: (variableOptions) => createTypographyVariables(config, variableOptions),
    toCss: (cssOptions) => createTypographyCss(config, cssOptions),
    toStylesheet: (stylesheetOptions) => createTypographyStylesheet(config, stylesheetOptions),
    scriptFor: (languageTag) => scriptForLanguage(languageTag, config.languages),
    styleFor: (script) => scriptStyle(config, script),
    styleForLanguage: (languageTag) =>
      scriptStyle(config, scriptForLanguage(languageTag, config.languages)),
    fontStack: (script) => fontStackFor(config, script),
  };
  return Object.freeze(typography);
}
