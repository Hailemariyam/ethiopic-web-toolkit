import { describe, expect, it, vi } from "vitest";
import { createEmitter } from "./events.js";

interface TestEvents {
  ping: number;
  pong: string;
}

describe("createEmitter", () => {
  it("calls listeners in order with the payload, and unsubscribes", () => {
    const emitter = createEmitter<TestEvents>();
    const calls: string[] = [];
    const stop = emitter.on("ping", (value) => calls.push(`a${value}`));
    emitter.on("ping", (value) => calls.push(`b${value}`));
    emitter.emit("ping", 1);
    stop();
    stop();
    emitter.emit("ping", 2);
    expect(calls).toEqual(["a1", "b1", "b2"]);
  });

  it("keeps one registration per function and type", () => {
    const emitter = createEmitter<TestEvents>();
    const listener = vi.fn();
    emitter.on("ping", listener);
    emitter.on("ping", listener);
    emitter.emit("ping", 1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(emitter.listenerCount("ping")).toBe(1);
  });

  it("runs once listeners a single time, and off removes them", () => {
    const emitter = createEmitter<TestEvents>();
    const once = vi.fn();
    const removed = vi.fn();
    emitter.once("ping", once);
    emitter.once("ping", removed);
    emitter.off("ping", removed);
    emitter.emit("ping", 1);
    emitter.emit("ping", 2);
    expect(once).toHaveBeenCalledOnce();
    expect(once).toHaveBeenCalledWith(1);
    expect(removed).not.toHaveBeenCalled();
  });

  it("skips listeners removed during an emit and defers ones added during it", () => {
    const emitter = createEmitter<TestEvents>();
    const late = vi.fn();
    const second = vi.fn();
    emitter.on("ping", () => {
      emitter.off("ping", second);
      emitter.on("ping", late);
    });
    emitter.on("ping", second);
    emitter.emit("ping", 1);
    expect(second).not.toHaveBeenCalled();
    expect(late).not.toHaveBeenCalled();
    emitter.emit("ping", 2);
    expect(late).toHaveBeenCalledWith(2);
  });

  it("isolates a throwing listener and reports its error", () => {
    const errors: unknown[] = [];
    const emitter = createEmitter<TestEvents>({ onListenerError: (error) => errors.push(error) });
    const after = vi.fn();
    const failure = new Error("listener failed");
    emitter.on("ping", () => {
      throw failure;
    });
    emitter.on("ping", after);
    emitter.emit("ping", 1);
    expect(after).toHaveBeenCalledWith(1);
    expect(errors).toEqual([failure]);
  });

  it("rethrows listener errors in a microtask by default", async () => {
    const queued: Array<() => void> = [];
    vi.stubGlobal("queueMicrotask", (callback: () => void) => queued.push(callback));
    const emitter = createEmitter<TestEvents>();
    emitter.on("pong", () => {
      throw new Error("boom");
    });
    expect(() => emitter.emit("pong", "x")).not.toThrow();
    expect(queued).toHaveLength(1);
    expect(() => queued[0]?.()).toThrow("boom");
  });

  it("counts and clears listeners", () => {
    const emitter = createEmitter<TestEvents>();
    emitter.on("ping", () => {});
    emitter.on("pong", () => {});
    emitter.on("pong", () => {});
    expect(emitter.listenerCount()).toBe(3);
    expect(emitter.listenerCount("pong")).toBe(2);
    emitter.off("ping", () => {});
    emitter.clear();
    expect(emitter.listenerCount()).toBe(0);
    expect(emitter.listenerCount("ping")).toBe(0);
    expect(() => emitter.off("ping", () => {})).not.toThrow();
    expect(() => emitter.emit("ping", 1)).not.toThrow();
  });
});
