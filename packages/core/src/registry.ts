import type { ValidationIssue } from "./errors.js";
import { EthiopicError, ValidationError } from "./errors.js";
import type { Listener, Unsubscribe } from "./events.js";
import { createEmitter } from "./events.js";

/** Anything a registry can hold: it needs a string `id`. */
export interface Identified {
  readonly id: string;
}

export interface RegisterOptions {
  /** Replace an entry with the same id instead of throwing `DUPLICATE_ID`. */
  readonly replace?: boolean;
}

/** Events a registry emits after it changes. */
export interface RegistryEvents<Item> {
  readonly register: { readonly item: Item; readonly replaced: Item | undefined };
  readonly unregister: { readonly item: Item };
}

/** A validated, observable collection of definitions keyed by id. */
export interface Registry<Item extends Identified> {
  /** What the registry holds, for messages: "keyboard layout", "language". */
  readonly kind: string;
  /** Number of entries. */
  readonly size: number;
  /**
   * Validates and adds an entry, then returns it.
   *
   * @throws ValidationError (`INVALID_VALUE`) when the entry is invalid; nothing is added.
   * @throws EthiopicError (`DUPLICATE_ID`) when the id is taken and `replace` isn't set.
   */
  register(item: Item, options?: RegisterOptions): Item;
  /** Removes an entry. Returns false when nothing had that id. */
  unregister(id: string): boolean;
  has(id: string): boolean;
  get(id: string): Item | undefined;
  /**
   * Like `get`, but throws for an unknown id, naming the ids that are registered.
   *
   * @throws EthiopicError (`UNKNOWN_ID`)
   */
  getOrThrow(id: string): Item;
  /** Every entry, in registration order (a replaced entry keeps its place). */
  list(): readonly Item[];
  on<Type extends keyof RegistryEvents<Item> & string>(
    type: Type,
    listener: Listener<RegistryEvents<Item>[Type]>,
  ): Unsubscribe;
}

export interface RegistryOptions<Item extends Identified> {
  /** What the registry holds, for messages: "keyboard layout". */
  readonly kind: string;
  /** Returns every problem with a candidate entry; an empty list accepts it. */
  readonly validate: (item: unknown) => readonly ValidationIssue[];
  /** Entries to register at creation, in order. */
  readonly items?: Iterable<Item>;
  /** Receives errors thrown by event listeners (see `createEmitter`). */
  readonly onListenerError?: (error: unknown) => void;
}

/**
 * Creates a registry. Entries are validated when registered, so code that reads from a
 * registry can trust the shape of what it gets back; this is how custom keyboard layouts and
 * language definitions are checked (SRS §15.4).
 */
export function createRegistry<Item extends Identified>(
  options: RegistryOptions<Item>,
): Registry<Item> {
  const { kind, validate } = options;
  const entries = new Map<string, Item>();
  const emitter = createEmitter<RegistryEvents<Item>>(
    options.onListenerError ? { onListenerError: options.onListenerError } : {},
  );

  const registry: Registry<Item> = {
    kind,
    get size() {
      return entries.size;
    },
    register(item, registerOptions = {}) {
      const issues = validate(item);
      if (issues.length > 0) {
        const id = typeof item === "object" && item !== null ? item.id : undefined;
        const subject = typeof id === "string" ? `${capitalize(kind)} "${id}"` : capitalize(kind);
        throw new ValidationError(subject, issues);
      }
      const replaced = entries.get(item.id);
      if (replaced && !registerOptions.replace) {
        throw new EthiopicError(
          "DUPLICATE_ID",
          `${capitalize(kind)} "${item.id}" is already registered. Pass { replace: true } to replace it.`,
        );
      }
      entries.set(item.id, item);
      emitter.emit("register", { item, replaced });
      return item;
    },
    unregister(id) {
      const item = entries.get(id);
      if (!item) return false;
      entries.delete(id);
      emitter.emit("unregister", { item });
      return true;
    },
    has: (id) => entries.has(id),
    get: (id) => entries.get(id),
    getOrThrow(id) {
      const item = entries.get(id);
      if (item) return item;
      const known = [...entries.keys()].map((key) => `"${key}"`).join(", ");
      throw new EthiopicError(
        "UNKNOWN_ID",
        `Unknown ${kind} "${id}". ${known ? `Registered: ${known}.` : `No ${kind} is registered.`}`,
      );
    },
    list: () => [...entries.values()],
    on: (type, listener) => emitter.on(type, listener),
  };

  for (const item of options.items ?? []) registry.register(item);
  return registry;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
