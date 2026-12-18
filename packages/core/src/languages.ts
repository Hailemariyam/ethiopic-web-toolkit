import type { ValidationIssue } from "./errors.js";
import type { Registry, RegistryOptions } from "./registry.js";
import { createRegistry } from "./registry.js";
import { describeValue, isCanonicalLanguageTag, isNonEmptyString } from "./validation.js";

/**
 * A language that can be written in Ethiopic script. Ethiopic is written left to right, so no
 * direction is recorded: text in any of these languages is `dir="ltr"`.
 */
export interface LanguageDefinition {
  /** ISO 639 language code, lowercase: `am`, `ti`, `gez`. The registry key. */
  readonly id: string;
  /** English name, as CLDR gives it. */
  readonly name: string;
  /**
   * The language's name for itself, when it is verified (built-ins take it from CLDR). Left out
   * rather than guessed; add one with a source in the pull request.
   */
  readonly nativeName?: string;
  /**
   * BCP 47 tag to put in `lang` attributes on Ethiopic-script text in this language. Equals `id`
   * when Ethiopic is the language's default script; otherwise it adds the script subtag
   * (`om-Ethi`), so browsers, screen readers and font fallback pick Ethiopic.
   */
  readonly tag: string;
  /** ISO 15924 code of the script the language is written in by default (CLDR likely subtags). */
  readonly defaultScript: string;
}

/**
 * Built-in languages. Names and default scripts come from CLDR 48 (Unicode's locale data, as
 * shipped in ICU 78); `languages.test.ts` checks them against the runtime's CLDR copy.
 */
export const BUILT_IN_LANGUAGES: readonly LanguageDefinition[] = Object.freeze([
  language({ id: "am", name: "Amharic", nativeName: "አማርኛ", tag: "am", defaultScript: "Ethi" }),
  language({ id: "ti", name: "Tigrinya", nativeName: "ትግርኛ", tag: "ti", defaultScript: "Ethi" }),
  language({ id: "gez", name: "Geez", tag: "gez", defaultScript: "Ethi" }),
  language({ id: "tig", name: "Tigre", tag: "tig", defaultScript: "Ethi" }),
  language({ id: "byn", name: "Blin", tag: "byn", defaultScript: "Ethi" }),
  // Afaan Oromoo is written in Latin script (Qubee) today; Ethiopic-script Oromo text is tagged
  // om-Ethi so it isn't mistaken for the Latin default (SRS §5.1).
  language({
    id: "om",
    name: "Oromo",
    nativeName: "Oromoo",
    tag: "om-Ethi",
    defaultScript: "Latn",
  }),
]);

function language(definition: LanguageDefinition): LanguageDefinition {
  return Object.freeze(definition);
}

const LANGUAGE_CODE = /^[a-z]{2,3}$/;
const SCRIPT_CODE = /^[A-Z][a-z]{3}$/;

/** Returns every problem with a language definition; an empty list means it is valid. */
export function validateLanguageDefinition(value: unknown): ValidationIssue[] {
  if (typeof value !== "object" || value === null) {
    return [{ path: "", message: `must be an object, got ${describeValue(value)}` }];
  }
  const definition = value as Record<string, unknown>;
  const issues: ValidationIssue[] = [];

  if (typeof definition.id !== "string" || !LANGUAGE_CODE.test(definition.id)) {
    issues.push({
      path: "id",
      message: `must be a lowercase ISO 639 code such as "am", got ${describeValue(definition.id)}`,
    });
  }
  if (!isNonEmptyString(definition.name)) {
    issues.push({ path: "name", message: "must be a non-empty string" });
  }
  if (definition.nativeName !== undefined && !isNonEmptyString(definition.nativeName)) {
    issues.push({ path: "nativeName", message: "must be a non-empty string when given" });
  }
  if (!isCanonicalLanguageTag(definition.tag)) {
    issues.push({
      path: "tag",
      message: `must be a canonical BCP 47 tag such as "am" or "om-Ethi", got ${describeValue(definition.tag)}`,
    });
  } else if (typeof definition.id === "string" && !definition.tag.startsWith(definition.id)) {
    issues.push({ path: "tag", message: `must start with the language code "${definition.id}"` });
  }
  if (typeof definition.defaultScript !== "string" || !SCRIPT_CODE.test(definition.defaultScript)) {
    issues.push({
      path: "defaultScript",
      message: `must be an ISO 15924 code such as "Ethi", got ${describeValue(definition.defaultScript)}`,
    });
  }
  return issues;
}

export interface LanguageRegistryOptions {
  /** Start with {@link BUILT_IN_LANGUAGES}. Default true. */
  readonly builtIns?: boolean;
  /** Receives errors thrown by event listeners. */
  readonly onListenerError?: RegistryOptions<LanguageDefinition>["onListenerError"];
}

/** Creates a language registry, holding the built-in languages unless `builtIns` is false. */
export function createLanguageRegistry(
  options: LanguageRegistryOptions = {},
): Registry<LanguageDefinition> {
  return createRegistry<LanguageDefinition>({
    kind: "language",
    validate: validateLanguageDefinition,
    items: options.builtIns === false ? [] : BUILT_IN_LANGUAGES,
    ...(options.onListenerError ? { onListenerError: options.onListenerError } : {}),
  });
}

let defaultLanguages: Registry<LanguageDefinition> | undefined;

/**
 * The shared language registry, created with the built-ins on first use. Register languages
 * here to make them available to every package and framework adapter in the application.
 */
export function getLanguageRegistry(): Registry<LanguageDefinition> {
  defaultLanguages ??= createLanguageRegistry();
  return defaultLanguages;
}
