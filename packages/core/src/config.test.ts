import { describe, expect, it, vi } from "vitest";
import {
  configure,
  createConfigStore,
  createCoreConfig,
  DEFAULT_CORE_CONFIG,
  getGlobalConfig,
  validateCoreConfig,
} from "./config.js";
import { ValidationError } from "./errors.js";

interface TestConfig {
  size: number;
  theme: { color: string; tags: string[] };
}

const defaults: TestConfig = { size: 1, theme: { color: "red", tags: ["a"] } };

const validate = (value: { readonly size: number }) =>
  value.size > 0 ? [] : [{ path: "size", message: "must be positive" }];

describe("createConfigStore", () => {
  it("resolves defaults into a deeply frozen copy", () => {
    const store = createConfigStore(defaults);
    expect(store.get()).toEqual(defaults);
    expect(store.get()).not.toBe(defaults);
    expect(Object.isFrozen(store.get().theme.tags)).toBe(true);
    expect(Object.isFrozen(defaults)).toBe(false);
  });

  it("deep-merges patches, replaces arrays and ignores undefined", () => {
    const store = createConfigStore(defaults);
    store.set({ theme: { color: "blue" } });
    store.set({ theme: { tags: ["x", "y"] }, size: undefined });
    expect(store.get()).toEqual({ size: 1, theme: { color: "blue", tags: ["x", "y"] } });
  });

  it("validates defaults and patches, leaving the store unchanged on failure", () => {
    expect(() => createConfigStore({ ...defaults, size: 0 }, { validate })).toThrow(
      "Configuration is invalid:\n  - size: must be positive",
    );
    const store = createConfigStore(defaults, { validate, name: "Test config" });
    expect(() => store.set({ size: -1 })).toThrow(ValidationError);
    expect(() => store.set({ size: -1 })).toThrow(/^Test config is invalid/);
    expect(store.get().size).toBe(1);
    expect(() => store.set("big" as never)).toThrow("a patch must be a plain object");
  });

  it("notifies subscribers only when the value changes", () => {
    const store = createConfigStore(defaults);
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    store.set({ theme: { color: "red" } });
    expect(listener).not.toHaveBeenCalled();
    const before = store.get();
    store.set({ size: 2 });
    expect(listener).toHaveBeenCalledExactlyOnceWith(store.get(), before);
    stop();
    store.set({ size: 3 });
    expect(listener).toHaveBeenCalledOnce();
  });

  it("resets to the base", () => {
    const store = createConfigStore(defaults);
    store.set({ size: 5 });
    store.reset();
    expect(store.get()).toEqual(defaults);
  });

  it("derives per-instance stores that follow the parent until they override", () => {
    const global = createConfigStore(defaults, { validate });
    const instance = global.derive({ theme: { color: "green" } });
    const listener = vi.fn();
    instance.subscribe(listener);

    global.set({ size: 4, theme: { color: "black" } });
    expect(instance.get()).toEqual({ size: 4, theme: { color: "green", tags: ["a"] } });
    expect(listener).toHaveBeenCalledOnce();

    global.set({ theme: { color: "white" } }); // the instance overrides color: no change
    expect(listener).toHaveBeenCalledOnce();

    instance.reset();
    expect(instance.get().theme.color).toBe("white");
    expect(() => instance.set({ size: 0 })).toThrow(ValidationError);
  });

  it("lets a parent subscriber read the child's updated value", () => {
    const global = createConfigStore(defaults);
    const instance = global.derive();
    let seen: number | undefined;
    global.subscribe(() => {
      seen = instance.get().size;
    });
    global.set({ size: 9 });
    expect(seen).toBe(9);
  });

  it("rejects invalid derive overrides without leaking a child", () => {
    const global = createConfigStore(defaults, { validate });
    expect(() => global.derive({ size: -2 })).toThrow(ValidationError);
    const child = global.derive();
    const grandchild = child.derive();
    const listener = vi.fn();
    grandchild.subscribe(listener);
    child.dispose();
    global.set({ size: 7 });
    expect(child.get().size).toBe(1);
    expect(listener).not.toHaveBeenCalled();
  });

  it("drops prototype-polluting keys from patches", () => {
    const store = createConfigStore<Record<string, unknown>>({ a: 1 });
    store.set(JSON.parse('{"__proto__": {"polluted": true}, "b": {"constructor": 1, "c": 2}}'));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(store.get())).toEqual(["a", "b"]);
    expect(store.get().b).toEqual({ c: 2 });
  });

  it("drops prototype-polluting keys from defaults", () => {
    const store = createConfigStore<Record<string, unknown>>(
      JSON.parse('{"x": [{"__proto__": {"bad": 1}, "ok": 1}]}'),
    );
    expect(store.get().x).toEqual([{ ok: 1 }]);
  });

  it("forwards subscriber errors to onListenerError", () => {
    const onListenerError = vi.fn();
    const store = createConfigStore(defaults, { onListenerError });
    store.subscribe(() => {
      throw new Error("subscriber");
    });
    store.set({ size: 2 });
    expect(onListenerError).toHaveBeenCalledOnce();
    expect(store.get().size).toBe(2);
  });
});

describe("core configuration", () => {
  it("defaults to Amharic with no keyboard layout", () => {
    expect(createCoreConfig().get()).toEqual({
      language: "am",
      keyboard: { enabled: true, layout: null },
    });
    expect(validateCoreConfig(DEFAULT_CORE_CONFIG)).toEqual([]);
  });

  it("accepts overrides at creation", () => {
    const config = createCoreConfig({ language: "ti", keyboard: { layout: "my-layout" } });
    expect(config.get()).toEqual({
      language: "ti",
      keyboard: { enabled: true, layout: "my-layout" },
    });
  });

  it("reports invalid values and misspelled keys", () => {
    const issues = validateCoreConfig({
      language: "not a tag",
      keyboard: { enabled: "yes", layout: "Power Geez", lyout: "x" },
      langauge: "am",
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "langauge",
      "language",
      "keyboard.lyout",
      "keyboard.enabled",
      "keyboard.layout",
    ]);
    expect(validateCoreConfig({ language: "am", keyboard: null })).toEqual([
      { path: "keyboard", message: "must be a plain object" },
    ]);
    expect(validateCoreConfig([])[0]?.message).toBe("must be a plain object, got an array");
  });

  it("rejects an invalid patch with every issue listed", () => {
    const config = createCoreConfig();
    expect(() => config.set({ keyboard: { layout: "Bad Id" } })).toThrow(
      /^Ethiopic configuration is invalid:\n {2}- keyboard\.layout:/,
    );
  });

  it("configures the global store, which derived stores follow", () => {
    const global = getGlobalConfig();
    expect(getGlobalConfig()).toBe(global);
    const field = global.derive({ keyboard: { enabled: false } });
    configure({ language: "gez" });
    expect(field.get()).toEqual({ language: "gez", keyboard: { enabled: false, layout: null } });
    global.reset();
    field.dispose();
  });
});
