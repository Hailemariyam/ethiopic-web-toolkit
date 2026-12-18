import { describe, expect, it, vi } from "vitest";
import { EthiopicError, ValidationError } from "./errors.js";
import { createRegistry } from "./registry.js";

interface Item {
  readonly id: string;
  readonly label: string;
}

function createItems(items?: Item[]) {
  return createRegistry<Item>({
    kind: "test item",
    validate: (value) =>
      typeof (value as Item | null)?.label === "string"
        ? []
        : [{ path: "label", message: "must be a string" }],
    ...(items ? { items } : {}),
  });
}

describe("createRegistry", () => {
  it("starts with the given items, in order", () => {
    const registry = createItems([
      { id: "b", label: "B" },
      { id: "a", label: "A" },
    ]);
    expect(registry.size).toBe(2);
    expect(registry.list().map((item) => item.id)).toEqual(["b", "a"]);
  });

  it("validates before adding and names the entry in the error", () => {
    const registry = createItems();
    const invalid = { id: "x" } as Item;
    expect(() => registry.register(invalid)).toThrow(ValidationError);
    expect(() => registry.register(invalid)).toThrow('Test item "x" is invalid');
    expect(() => registry.register(null as unknown as Item)).toThrow(/^Test item is invalid/);
    expect(registry.has("x")).toBe(false);
  });

  it("refuses duplicate ids unless replace is set, keeping the entry's position", () => {
    const registry = createItems([
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ]);
    try {
      registry.register({ id: "a", label: "A2" });
      expect.unreachable();
    } catch (error) {
      expect((error as EthiopicError).code).toBe("DUPLICATE_ID");
      expect((error as Error).message).toBe(
        'Test item "a" is already registered. Pass { replace: true } to replace it.',
      );
    }
    const replacement = { id: "a", label: "A2" };
    expect(registry.register(replacement, { replace: true })).toBe(replacement);
    expect(registry.list()).toEqual([replacement, { id: "b", label: "B" }]);
  });

  it("emits register and unregister events", () => {
    const registry = createItems();
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    registry.on("register", onRegister);
    registry.on("unregister", onUnregister);
    const first = { id: "a", label: "A" };
    const second = { id: "a", label: "A2" };
    registry.register(first);
    registry.register(second, { replace: true });
    expect(onRegister).toHaveBeenNthCalledWith(1, { item: first, replaced: undefined });
    expect(onRegister).toHaveBeenNthCalledWith(2, { item: second, replaced: first });
    expect(registry.unregister("a")).toBe(true);
    expect(registry.unregister("a")).toBe(false);
    expect(onUnregister).toHaveBeenCalledExactlyOnceWith({ item: second });
  });

  it("returns entries by id, or throws UNKNOWN_ID", () => {
    const registry = createItems([{ id: "a", label: "A" }]);
    expect(registry.get("a")?.label).toBe("A");
    expect(registry.get("z")).toBeUndefined();
    expect(registry.getOrThrow("a").label).toBe("A");
    expect(() => registry.getOrThrow("z")).toThrow(EthiopicError);
    expect(() => registry.getOrThrow("z")).toThrow('Unknown test item "z". Registered: "a".');
  });

  it("returns a copy from list", () => {
    const registry = createItems([{ id: "a", label: "A" }]);
    const listed = registry.list() as Item[];
    listed.pop();
    expect(registry.size).toBe(1);
  });
});
