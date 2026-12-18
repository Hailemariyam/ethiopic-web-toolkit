import type { ValidationIssue } from "./errors.js";
import { ValidationError } from "./errors.js";
import type { Unsubscribe } from "./events.js";
import { createEmitter } from "./events.js";
import {
  describeValue,
  isIdentifier,
  isLanguageTag,
  isPlainObject,
  unknownKeyIssues,
} from "./validation.js";

type Primitive = string | number | boolean | bigint | symbol | null | undefined;
type AnyFunction = (...args: never[]) => unknown;

/** `T` with every property, at every depth, read-only. */
export type DeepReadonly<T> = T extends Primitive | AnyFunction
  ? T
  : T extends readonly (infer Element)[]
    ? readonly DeepReadonly<Element>[]
    : { readonly [Key in keyof T]: DeepReadonly<T[Key]> };

/**
 * `T` with every object property, at every depth, optional. Arrays are replaced, not merged.
 * Properties also accept `undefined`, which means "leave as it is", so options objects with
 * unset fields (`{ layout: props.layout }`) can be passed straight through.
 */
export type DeepPartial<T> = T extends Primitive | AnyFunction | readonly unknown[]
  ? T
  : { [Key in keyof T]?: DeepPartial<T[Key]> | undefined };

/**
 * A layered, observable configuration. Each store resolves its value from a base (the defaults,
 * or its parent store) plus its own overrides, which gives the SRS §14.1 layers:
 *
 * - global: one store per package, changed with `set` at startup or at runtime;
 * - per instance: `derive()` a child store for one text field or component. It follows the
 *   parent's changes until it overrides a setting itself.
 */
export interface ConfigStore<T extends object> {
  /** The resolved configuration: deeply frozen, and a new object after each change. */
  get(): DeepReadonly<T>;
  /**
   * Merges `patch` into this store's overrides. Objects merge key by key; arrays and other
   * values replace; `undefined` leaves a setting as it is.
   *
   * @throws ValidationError when the result would be invalid; the store is left unchanged.
   */
  set(patch: DeepPartial<T>): void;
  /** Drops this store's overrides, returning to its base. */
  reset(): void;
  /** Calls `listener` after each change of the resolved value. */
  subscribe(listener: (value: DeepReadonly<T>, previous: DeepReadonly<T>) => void): Unsubscribe;
  /** Creates a child store layered on this one. Call the child's `dispose` when done with it. */
  derive(overrides?: DeepPartial<T>): ConfigStore<T>;
  /** Detaches a derived store from its parent and removes its listeners. */
  dispose(): void;
}

export interface ConfigStoreOptions<T extends object> {
  /** Names the configuration in error messages. Default "Configuration". */
  readonly name?: string;
  /**
   * Returns every problem with a resolved configuration; an empty list accepts it. Check each
   * setting on its own: derived stores rely on two valid layers merging into a valid result.
   */
  readonly validate?: (value: DeepReadonly<T>) => readonly ValidationIssue[];
  /** Receives errors thrown by subscribers (see `createEmitter`). */
  readonly onListenerError?: (error: unknown) => void;
}

/**
 * Creates a configuration store over `defaults`. The defaults are validated immediately, so a
 * broken default fails at startup rather than on first use.
 *
 * @throws ValidationError when the defaults are invalid.
 */
export function createConfigStore<T extends object>(
  defaults: T,
  options: ConfigStoreOptions<T> = {},
): ConfigStore<T> {
  const frozenDefaults = deepFreeze(cloneData(defaults)) as DeepReadonly<T>;
  check(frozenDefaults, options);
  return createLayer(() => frozenDefaults, options).store;
}

interface Layer<T extends object> {
  readonly store: ConfigStore<T>;
  readonly refresh: () => void;
}

function createLayer<T extends object>(
  getBase: () => DeepReadonly<T>,
  options: ConfigStoreOptions<T>,
  detach?: () => void,
): Layer<T> {
  let overrides: Record<string, unknown> = {};
  const resolve = () => deepFreeze(merge(getBase(), overrides)) as DeepReadonly<T>;
  let value = resolve();
  const emitter = createEmitter<{
    change: { readonly value: DeepReadonly<T>; readonly previous: DeepReadonly<T> };
  }>(options.onListenerError ? { onListenerError: options.onListenerError } : {});
  const children = new Set<Layer<T>>();

  function refresh(): void {
    const next = resolve();
    if (deepEqual(next, value)) return;
    const previous = value;
    value = next;
    // Children re-resolve before this store's subscribers run, so a subscriber reading a
    // child sees the new value.
    for (const child of [...children]) child.refresh();
    emitter.emit("change", { value, previous });
  }

  const store: ConfigStore<T> = {
    get: () => value,
    set(patch) {
      if (!isPlainObject(patch)) {
        throw new ValidationError(options.name ?? "Configuration", [
          { path: "", message: `a patch must be a plain object, got ${describeValue(patch)}` },
        ]);
      }
      const nextOverrides = merge(overrides, patch) as Record<string, unknown>;
      check(merge(getBase(), nextOverrides) as DeepReadonly<T>, options);
      overrides = nextOverrides;
      refresh();
    },
    reset() {
      overrides = {};
      refresh();
    },
    subscribe: (listener) =>
      emitter.on("change", (change) => listener(change.value, change.previous)),
    derive(childOverrides) {
      const child: Layer<T> = createLayer(
        () => value,
        options,
        () => children.delete(child),
      );
      children.add(child);
      if (childOverrides !== undefined) {
        try {
          child.store.set(childOverrides);
        } catch (error) {
          child.store.dispose();
          throw error;
        }
      }
      return child.store;
    },
    dispose() {
      detach?.();
      emitter.clear();
      for (const child of [...children]) child.store.dispose();
    },
  };
  return { store, refresh };
}

function check<T extends object>(value: DeepReadonly<T>, options: ConfigStoreOptions<T>): void {
  const issues = options.validate?.(value) ?? [];
  if (issues.length > 0) throw new ValidationError(options.name ?? "Configuration", issues);
}

// Keys that would reach Object.prototype through assignment. Configuration can come from JSON
// (SRS §15.4), so merging skips them instead of copying them.
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
// Object.hasOwn would raise the minimum Safari version to 15.4 (docs/browser-support.md).
const hasOwn = Object.prototype.hasOwnProperty;

function merge(base: unknown, patch: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(patch)) return cloneData(patch);
  const result: Record<string, unknown> = { ...base };
  for (const [key, patchValue] of Object.entries(patch)) {
    if (patchValue === undefined || UNSAFE_KEYS.has(key)) continue;
    const baseValue = result[key];
    result[key] =
      isPlainObject(baseValue) && isPlainObject(patchValue)
        ? merge(baseValue, patchValue)
        : cloneData(patchValue);
  }
  return result;
}

function cloneData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneData);
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!UNSAFE_KEYS.has(key)) copy[key] = cloneData(entry);
    }
    return copy;
  }
  return value;
}

function deepFreeze<Value>(value: Value): Value {
  if (Array.isArray(value) || isPlainObject(value)) {
    for (const entry of Object.values(value)) deepFreeze(entry);
    Object.freeze(value);
  }
  return value;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((entry, index) => deepEqual(entry, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => hasOwn.call(b, key) && deepEqual(a[key], b[key]))
    );
  }
  return false;
}

/** Settings shared by every package: the language and keyboard defaults. */
export interface CoreConfig {
  /** Language of Ethiopic-script text: an id or tag from the language registry, such as `am`. */
  language: string;
  keyboard: {
    /** Whether keyboard conversion starts switched on. */
    enabled: boolean;
    /** Id of the default keyboard layout, or `null` for none. */
    layout: string | null;
  };
}

export const DEFAULT_CORE_CONFIG: DeepReadonly<CoreConfig> = Object.freeze({
  language: "am",
  keyboard: Object.freeze({ enabled: true, layout: null }),
});

/** Returns every problem with a core configuration, including unknown (misspelled) keys. */
export function validateCoreConfig(value: unknown): ValidationIssue[] {
  if (!isPlainObject(value)) {
    return [{ path: "", message: `must be a plain object, got ${describeValue(value)}` }];
  }
  const issues = unknownKeyIssues(value, ["language", "keyboard"]);
  if (!isLanguageTag(value.language)) {
    issues.push({
      path: "language",
      message: `must be a BCP 47 language tag such as "am", got ${describeValue(value.language)}`,
    });
  }
  const keyboard = value.keyboard;
  if (!isPlainObject(keyboard)) {
    issues.push({ path: "keyboard", message: "must be a plain object" });
    return issues;
  }
  issues.push(...unknownKeyIssues(keyboard, ["enabled", "layout"], "keyboard"));
  if (typeof keyboard.enabled !== "boolean") {
    issues.push({
      path: "keyboard.enabled",
      message: `must be true or false, got ${describeValue(keyboard.enabled)}`,
    });
  }
  if (keyboard.layout !== null && !isIdentifier(keyboard.layout)) {
    issues.push({
      path: "keyboard.layout",
      message: `must be a layout id such as "power-geez", or null, got ${describeValue(keyboard.layout)}`,
    });
  }
  return issues;
}

/** Creates a core configuration store, validated with {@link validateCoreConfig}. */
export function createCoreConfig(overrides?: DeepPartial<CoreConfig>): ConfigStore<CoreConfig> {
  const store = createConfigStore<CoreConfig>(DEFAULT_CORE_CONFIG as CoreConfig, {
    name: "Ethiopic configuration",
    validate: validateCoreConfig,
  });
  if (overrides !== undefined) store.set(overrides);
  return store;
}

let globalConfig: ConfigStore<CoreConfig> | undefined;

/** The application-wide core configuration store, created with the defaults on first use. */
export function getGlobalConfig(): ConfigStore<CoreConfig> {
  globalConfig ??= createCoreConfig();
  return globalConfig;
}

/**
 * Changes the application-wide configuration. Stores derived from it follow the change.
 *
 * @example configure({ language: "ti", keyboard: { layout: "my-layout" } });
 * @throws ValidationError when the result would be invalid; nothing changes.
 */
export function configure(patch: DeepPartial<CoreConfig>): void {
  getGlobalConfig().set(patch);
}
