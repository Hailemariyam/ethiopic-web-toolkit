// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as elements from "./index.js";

describe("server rendering", () => {
  it("imports without a DOM, and defining does nothing there", () => {
    expect(typeof HTMLElement).toBe("undefined");
    expect(() => elements.defineEthiopicElements()).not.toThrow();
    expect(elements.KEYBOARD_CHANGE_EVENT).toBe("ethiopic-keyboard-change");
  });
});
