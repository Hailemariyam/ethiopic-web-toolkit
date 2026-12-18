export type {
  EmphasisStyle,
  FontSizeOptions,
  FontSizeStep,
  GenericFamily,
  HeadingLevel,
  HeadingOptions,
  PresetOptions,
  ResolvedScript,
  ResolvedTypography,
  Script,
  ScriptOptions,
  ScriptStyle,
  ScriptValue,
  SpacingValue,
  TextAlign,
  TypographyOptions,
  TypographyPreset,
  WordBreak,
} from "./types.js";

export type { CreateTypographyContext, Typography } from "./configuration/create.js";
export { createTypography, DEFAULT_PRESET } from "./configuration/create.js";
export { GENERIC_FAMILIES, validateTypographyOptions } from "./configuration/validate.js";
export {
  defaultEthiopicLanguages,
  scriptForLanguage,
  UNDETERMINED_ETHIOPIC,
} from "./configuration/languages.js";

export type { PresetRegistryOptions } from "./presets/registry.js";
export {
  createPresetRegistry,
  getPresetRegistry,
  validateTypographyPreset,
} from "./presets/registry.js";
export { DEFAULT_PRESET_OPTIONS, TYPOGRAPHY_PRESETS } from "./presets/presets.js";

export type { FontWeightName } from "./tokens/weights.js";
export { FONT_WEIGHTS, isFontWeight } from "./tokens/weights.js";
export {
  createFontSizeScale,
  FONT_SIZE_STEPS,
  HEADING_LEVELS,
  HEADING_STEPS,
} from "./tokens/scale.js";

export type { CssVariablesOptions, VariableOptions } from "./css/variables.js";
export {
  createTypographyCss,
  createTypographyVariables,
  fontStackFor,
  scriptStyle,
} from "./css/variables.js";
export type { StylesheetOptions } from "./css/stylesheet.js";
export { BLOCK_ELEMENTS, createTypographyStylesheet } from "./css/stylesheet.js";
