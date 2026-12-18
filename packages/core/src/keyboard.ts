import type { ValidationIssue } from "./errors.js";
import type { Registry, RegistryOptions } from "./registry.js";
import { createRegistry } from "./registry.js";
import {
  describeValue,
  isCanonicalLanguageTag,
  isIdentifier,
  isNonEmptyString,
  isPlainObject,
  joinPath,
} from "./validation.js";

/** Modifier keys held during a keystroke. */
export interface KeyboardModifiers {
  readonly shift: boolean;
  readonly alt: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
}

/** One keystroke, independent of any DOM event object. */
export interface KeyboardInput {
  /**
   * The character the key produced on the user's own keyboard (`KeyboardEvent.key`): `"s"`,
   * `"S"`, `";"`. Phonetic layouts such as Power Geez map these characters.
   */
  readonly key: string;
  /**
   * The physical key (`KeyboardEvent.code`), when the caller knows it. The live adapter in
   * `@ethiopic/keyboard/dom` reads input events, which don't report it, so layouts used there
   * must map characters.
   */
  readonly code?: string;
  readonly modifiers: KeyboardModifiers;
}

/**
 * What a layout remembers between keystrokes, beyond the text itself. Each layout defines its
 * own contents (a rule-based layout records where a composition was stopped, for example). The
 * engine stores it without looking inside, and replaces it with {@link INITIAL_KEYBOARD_STATE}
 * whenever the caret moves or the text changes some other way.
 */
export type KeyboardState = Readonly<Record<string, unknown>>;

/** The state before any keystroke, and after the caret moves. */
export const INITIAL_KEYBOARD_STATE: KeyboardState = Object.freeze({});

/** How many code points of text before the caret the engine passes to a layout, at most. */
export const KEYBOARD_CONTEXT_LENGTH = 32;

/**
 * What a layout sees besides the keystroke. Ethiopic input methods compose a syllable from the
 * text already typed: after ስ, the key `a` replaces it with ሳ. So a layout gets the text before
 * the caret, wherever that text came from.
 */
export interface KeyboardContext {
  /**
   * Text immediately before the caret (or before the selection, which the keystroke replaces):
   * up to {@link KEYBOARD_CONTEXT_LENGTH} code points, fewer at the start of a field.
   */
  readonly before: string;
  /** What the layout returned after its previous keystroke, or the initial state. */
  readonly state: KeyboardState;
}

/**
 * The layout doesn't handle the key: the browser, or the next handler, inserts the key's text
 * unchanged. `state` is the layout's state once that text has been inserted.
 */
export interface KeyboardPassThrough {
  readonly handled: false;
  readonly state: KeyboardState;
}

/** The layout handled the key: remove `deleteBefore` characters before the caret, then insert. */
export interface KeyboardEdit {
  readonly handled: true;
  /**
   * Characters (code points, not UTF-16 units) to remove immediately before the caret. At most
   * the length of `context.before`.
   */
  readonly deleteBefore: number;
  /** Text to insert at the caret, after the deletion. May be empty. */
  readonly insert: string;
  readonly state: KeyboardState;
}

export type KeyboardResult = KeyboardPassThrough | KeyboardEdit;

/**
 * Whether a layout's mapping has been checked against authentic references. SRS §7.1 requires
 * Power Geez and Visual Geez to be verified before they are called compatible; see
 * standards/keyboard-layouts for what counts as verification.
 */
export interface LayoutVerification {
  readonly status: "verified" | "unverified";
  /** Where the mapping was checked: documentation URLs, reference implementations, fixtures. */
  readonly references?: readonly string[];
  readonly notes?: string;
}

/**
 * A keyboard layout. Layouts are pure: `process` maps a keystroke and its context to a result,
 * with no access to the DOM, so the same layout runs in live input, programmatic conversion and
 * tests. The keyboard engine applies the results to the text field.
 */
export interface KeyboardLayout {
  /** Kebab-case id, unique in a registry: `power-geez`. */
  readonly id: string;
  /** Display name: "Power Geez". */
  readonly name: string;
  /** Canonical BCP 47 tags of the languages the layout is meant for (at least one). */
  readonly languages: readonly string[];
  readonly description?: string;
  /** Layouts without verification are treated as unverified. */
  readonly verification?: LayoutVerification;
  /** Must be deterministic: the same input and context always give the same result. */
  process(input: KeyboardInput, context: KeyboardContext): KeyboardResult;
}

/** True when the layout declares a verified mapping. */
export function isVerifiedLayout(layout: KeyboardLayout): boolean {
  return layout.verification?.status === "verified";
}

/** Returns every problem with a keyboard layout; an empty list means it is valid. */
export function validateKeyboardLayout(value: unknown): ValidationIssue[] {
  if (typeof value !== "object" || value === null) {
    return [{ path: "", message: `must be an object, got ${describeValue(value)}` }];
  }
  // Layouts may be class instances, so properties are read, not checked for ownership.
  const layout = value as Record<string, unknown>;
  const issues: ValidationIssue[] = [];

  if (!isIdentifier(layout.id)) {
    issues.push({
      path: "id",
      message: `must be a kebab-case identifier such as "power-geez", got ${describeValue(layout.id)}`,
    });
  }
  if (!isNonEmptyString(layout.name)) {
    issues.push({ path: "name", message: "must be a non-empty string" });
  }
  if (!Array.isArray(layout.languages) || layout.languages.length === 0) {
    issues.push({ path: "languages", message: "must list at least one BCP 47 language tag" });
  } else {
    layout.languages.forEach((tag: unknown, index) => {
      if (!isCanonicalLanguageTag(tag)) {
        issues.push({
          path: joinPath("languages", index),
          message: `must be a canonical BCP 47 tag such as "am", got ${describeValue(tag)}`,
        });
      }
    });
  }
  if (layout.description !== undefined && typeof layout.description !== "string") {
    issues.push({ path: "description", message: "must be a string when given" });
  }
  if (layout.verification !== undefined) {
    issues.push(...validateVerification(layout.verification));
  }
  if (typeof layout.process !== "function") {
    issues.push({ path: "process", message: "must be a function" });
  }
  return issues;
}

function validateVerification(value: unknown): ValidationIssue[] {
  if (!isPlainObject(value)) {
    return [{ path: "verification", message: "must be an object when given" }];
  }
  const issues: ValidationIssue[] = [];
  if (value.status !== "verified" && value.status !== "unverified") {
    issues.push({
      path: "verification.status",
      message: `must be "verified" or "unverified", got ${describeValue(value.status)}`,
    });
  }
  if (value.references !== undefined) {
    if (!Array.isArray(value.references)) {
      issues.push({ path: "verification.references", message: "must be an array of strings" });
    } else {
      value.references.forEach((reference: unknown, index) => {
        if (!isNonEmptyString(reference)) {
          issues.push({
            path: joinPath("verification.references", index),
            message: "must be a non-empty string",
          });
        }
      });
    }
  }
  if (value.status === "verified" && !Array.isArray(value.references)) {
    issues.push({
      path: "verification.references",
      message: "are required for a verified layout: list what the mapping was checked against",
    });
  }
  if (value.notes !== undefined && typeof value.notes !== "string") {
    issues.push({ path: "verification.notes", message: "must be a string when given" });
  }
  return issues;
}

export interface LayoutRegistryOptions {
  /** Layouts to register at creation, in order. */
  readonly layouts?: Iterable<KeyboardLayout>;
  /** Receives errors thrown by event listeners. */
  readonly onListenerError?: RegistryOptions<KeyboardLayout>["onListenerError"];
}

/**
 * Creates a keyboard layout registry. Custom layouts are registered here without changing the
 * engine (SRS §7.1), and are validated on the way in (SRS §15.4).
 */
export function createLayoutRegistry(
  options: LayoutRegistryOptions = {},
): Registry<KeyboardLayout> {
  return createRegistry<KeyboardLayout>({
    kind: "keyboard layout",
    validate: validateKeyboardLayout,
    ...(options.layouts ? { items: options.layouts } : {}),
    ...(options.onListenerError ? { onListenerError: options.onListenerError } : {}),
  });
}

let defaultLayouts: Registry<KeyboardLayout> | undefined;

/**
 * The shared keyboard layout registry, empty until layouts are registered (the keyboard package
 * registers its built-in layouts). Framework adapters look layouts up here by id.
 */
export function getLayoutRegistry(): Registry<KeyboardLayout> {
  defaultLayouts ??= createLayoutRegistry();
  return defaultLayouts;
}
