import { EthiopicError, ValidationError } from "@ethiopic/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { countGraphemes, sliceGraphemes, splitGraphemes, truncateText } from "./graphemes.js";

describe("graphemes", () => {
  it("keeps syllables with their combining marks, and astral syllables whole", () => {
    expect(splitGraphemes("ሰ፟ላ፝ም")).toEqual(["ሰ፟", "ላ፝", "ም"]);
    expect(splitGraphemes("\u{1e7e0}\u{1e7e1}")).toEqual(["\u{1e7e0}", "\u{1e7e1}"]);
    expect(countGraphemes("ሰ፟ላም")).toBe(3);
    expect("ሰ፟ላም".length).toBe(4);
    expect(splitGraphemes("")).toEqual([]);
  });

  it("slices by grapheme", () => {
    expect(sliceGraphemes("ሰ፟ላም", 0, 1)).toBe("ሰ፟");
    expect(sliceGraphemes("ሰ፟ላም", 1)).toBe("ላም");
    expect(sliceGraphemes("ሰ፟ላም", -1)).toBe("ም");
    expect(() => sliceGraphemes("ሰ", 0.5)).toThrow("start must be an integer, got 0.5.");
    expect(() => sliceGraphemes("ሰ", 0, "2" as unknown as number)).toThrow(
      /end must be an integer/,
    );
  });

  it("truncates without cutting marks off, and drops separators before the ellipsis", () => {
    expect(truncateText("ሰላም፡ዓለም", 5)).toBe("ሰላም…");
    expect(truncateText("ሰላም ዓለም", 5)).toBe("ሰላም…");
    expect(truncateText("ሰ፟ላም", 2)).toBe("ሰ፟…");
    expect(truncateText("ሰላም", 3)).toBe("ሰላም");
    expect(truncateText("ሰላም", 10)).toBe("ሰላም");
    expect(truncateText("ሰላምዓለም", 4, { ellipsis: "..." })).toBe("ሰ...");
    expect(truncateText("ሰላምዓለም", 2, { ellipsis: "..." })).toBe("..");
    expect(truncateText("ሰላምዓለም", 3, { ellipsis: "" })).toBe("ሰላም");
    expect(truncateText("ሰላም", 0)).toBe("");
  });

  it("rejects invalid arguments", () => {
    expect(() => truncateText("ሰላም", -1)).toThrow(EthiopicError);
    expect(() => truncateText("ሰላም", Number.NaN)).toThrow(/maxLength must be an integer/);
    expect(() => truncateText("ሰላም", 2, { ellipsis: 1 } as unknown as object)).toThrow(
      ValidationError,
    );
    expect(() => truncateText(1 as unknown as string, 2)).toThrow(/text must be a string/);
  });
});

describe("graphemes without Intl.Segmenter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to keeping each character with the marks after it", () => {
    vi.stubGlobal("Intl", { ...Intl, Segmenter: undefined });
    expect(splitGraphemes("ሰ፟ላ፝ም\u{1e7e0}")).toEqual(["ሰ፟", "ላ፝", "ም", "\u{1e7e0}"]);
    expect(splitGraphemes("a\r\nb")).toEqual(["a", "\r\n", "b"]);
    expect(splitGraphemes("፟x")).toEqual(["፟", "x"]);
    expect(splitGraphemes("")).toEqual([]);
    expect(truncateText("ሰ፟ላም", 2)).toBe("ሰ፟…");
  });
});
