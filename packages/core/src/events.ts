/** Removes the listener it was returned for. Calling it again does nothing. */
export type Unsubscribe = () => void;

/** A listener for one event type. */
export type Listener<Payload> = (payload: Payload) => void;

/**
 * A small, typed, synchronous event emitter. `Events` maps event names to payload types, such
 * as `{ change: { value: string } }`; an interface works as well as a type literal.
 */
export interface Emitter<Events extends object> {
  /** Adds a listener. Adding the same function twice for one type keeps one registration. */
  on<Type extends keyof Events & string>(type: Type, listener: Listener<Events[Type]>): Unsubscribe;
  /** Adds a listener that is removed before its first call. */
  once<Type extends keyof Events & string>(
    type: Type,
    listener: Listener<Events[Type]>,
  ): Unsubscribe;
  /** Removes a listener added with `on` or `once`. */
  off<Type extends keyof Events & string>(type: Type, listener: Listener<Events[Type]>): void;
  /**
   * Calls the listeners of `type` in the order they were added. A listener removed during the
   * call is skipped; one added during the call waits for the next emit. A listener that throws
   * doesn't stop the others: its error goes to `onListenerError`.
   */
  emit<Type extends keyof Events & string>(type: Type, payload: Events[Type]): void;
  /** Number of listeners for `type`, or for all types when omitted. */
  listenerCount(type?: keyof Events & string): number;
  /** Removes every listener. */
  clear(): void;
}

export interface EmitterOptions {
  /**
   * Receives errors thrown by listeners. By default they are rethrown in a microtask, so they
   * reach the environment's uncaught-error reporting without breaking the code that emitted.
   */
  readonly onListenerError?: (error: unknown) => void;
}

// Core compiles against the ECMAScript library only, so a DOM API fails the typecheck. That is
// how "framework independent" is enforced. queueMicrotask is a host function that every
// supported browser and Node.js provide, so it is typed here, where it is used. Typing it here
// rather than as a global keeps packages that compile core from source free of the declaration.
interface MicrotaskHost {
  queueMicrotask(callback: () => void): void;
}

function rethrowLater(error: unknown): void {
  (globalThis as unknown as MicrotaskHost).queueMicrotask(() => {
    throw error;
  });
}

/** Creates a typed event emitter. Every event in the toolkit goes through one of these. */
export function createEmitter<Events extends object>(
  options: EmitterOptions = {},
): Emitter<Events> {
  const onListenerError = options.onListenerError ?? rethrowLater;
  // Per type: listener → whether it is a `once` listener. Maps keep insertion order.
  const listeners = new Map<string, Map<Listener<never>, boolean>>();

  function add(type: string, listener: Listener<never>, once: boolean): Unsubscribe {
    let forType = listeners.get(type);
    if (!forType) {
      forType = new Map();
      listeners.set(type, forType);
    }
    forType.set(listener, once);
    return () => remove(type, listener);
  }

  function remove(type: string, listener: Listener<never>): void {
    const forType = listeners.get(type);
    if (!forType) return;
    forType.delete(listener);
    if (forType.size === 0) listeners.delete(type);
  }

  return {
    on: (type, listener) => add(type, listener as Listener<never>, false),
    once: (type, listener) => add(type, listener as Listener<never>, true),
    off: (type, listener) => remove(type, listener as Listener<never>),
    emit(type, payload) {
      const forType = listeners.get(type);
      if (!forType) return;
      for (const [listener, once] of [...forType]) {
        if (!forType.has(listener)) continue;
        if (once) remove(type, listener);
        try {
          (listener as Listener<typeof payload>)(payload);
        } catch (error) {
          onListenerError(error);
        }
      }
    },
    listenerCount(type) {
      if (type !== undefined) return listeners.get(type)?.size ?? 0;
      let total = 0;
      for (const forType of listeners.values()) total += forType.size;
      return total;
    },
    clear: () => listeners.clear(),
  };
}
