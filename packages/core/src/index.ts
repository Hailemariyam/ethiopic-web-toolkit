export type { EthiopicErrorCode, ValidationIssue } from "./errors.js";
export { EthiopicError, ValidationError } from "./errors.js";

export {
  describeValue,
  isCanonicalLanguageTag,
  isIdentifier,
  isLanguageTag,
  isNonEmptyString,
  isPlainObject,
  joinPath,
  unknownKeyIssues,
} from "./validation.js";

export type { Emitter, EmitterOptions, Listener, Unsubscribe } from "./events.js";
export { createEmitter } from "./events.js";

export type {
  Identified,
  RegisterOptions,
  Registry,
  RegistryEvents,
  RegistryOptions,
} from "./registry.js";
export { createRegistry } from "./registry.js";

export type {
  ConfigStore,
  ConfigStoreOptions,
  CoreConfig,
  DeepPartial,
  DeepReadonly,
} from "./config.js";
export {
  configure,
  createConfigStore,
  createCoreConfig,
  DEFAULT_CORE_CONFIG,
  getGlobalConfig,
  validateCoreConfig,
} from "./config.js";

export type { LanguageDefinition, LanguageRegistryOptions } from "./languages.js";
export {
  BUILT_IN_LANGUAGES,
  createLanguageRegistry,
  getLanguageRegistry,
  validateLanguageDefinition,
} from "./languages.js";

export type {
  KeyboardContext,
  KeyboardEdit,
  KeyboardInput,
  KeyboardLayout,
  KeyboardModifiers,
  KeyboardPassThrough,
  KeyboardResult,
  KeyboardState,
  LayoutRegistryOptions,
  LayoutVerification,
} from "./keyboard.js";
export {
  createLayoutRegistry,
  getLayoutRegistry,
  INITIAL_KEYBOARD_STATE,
  isVerifiedLayout,
  KEYBOARD_CONTEXT_LENGTH,
  validateKeyboardLayout,
} from "./keyboard.js";

export {
  codePointLength,
  formatCodePoint,
  isCodePoint,
  MAX_CODE_POINT,
  parseCodePoint,
  toCodePoints,
} from "./unicode/code-points.js";
export type { CodePointRange } from "./unicode/ranges.js";
export { countCodePoints, isInRanges } from "./unicode/ranges.js";
export type { EthiopicBlockId, UnicodeBlock } from "./unicode/blocks.js";
export {
  ETHIOPIC_BLOCKS,
  ETHIOPIC_RANGES,
  getEthiopicBlock,
  isEthiopicCodePoint,
  UNICODE_VERSION,
} from "./unicode/blocks.js";
