import { describe, expect, it } from "vitest";
import { defineEthiopicElements } from "./define.js";

describe("defineEthiopicElements", () => {
  it("defines the element once, and does nothing when called again", () => {
    defineEthiopicElements();
    const element = customElements.get("ethiopic-keyboard");
    expect(element).toBeTypeOf("function");
    defineEthiopicElements();
    expect(customElements.get("ethiopic-keyboard")).toBe(element);
  });

  it("takes another name and registry", () => {
    defineEthiopicElements({ keyboard: "my-keyboard" });
    expect(customElements.get("my-keyboard")).not.toBe(customElements.get("ethiopic-keyboard"));
    const definitions = new Map<string, CustomElementConstructor>();
    const registry = {
      get: (name: string) => definitions.get(name),
      define: (name: string, element: CustomElementConstructor) => definitions.set(name, element),
    } as unknown as CustomElementRegistry;
    defineEthiopicElements({ registry });
    expect(definitions.get("ethiopic-keyboard")).toBeTypeOf("function");
    expect(definitions.get("ethiopic-keyboard")).not.toBe(customElements.get("ethiopic-keyboard"));
  });

  it("refuses a name another script defined", () => {
    customElements.define("other-keyboard", class extends HTMLElement {});
    expect(() => defineEthiopicElements({ keyboard: "other-keyboard" })).toThrow(
      expect.objectContaining({ code: "INVALID_VALUE" }),
    );
  });
});
