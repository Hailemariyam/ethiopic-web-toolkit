import { ETHIOPIC_RANGES, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { normalizeEthiopic, repairFullStops } from "./normalize.js";

const ethiopic = ETHIOPIC_RANGES.flatMap(({ start, end }) =>
  Array.from({ length: end - start + 1 }, (_, offset) => String.fromCodePoint(start + offset)),
).join("");

describe("normalizeEthiopic", () => {
  it("never changes an Ethiopic character, in any normalization form", () => {
    expect(normalizeEthiopic(ethiopic)).toBe(ethiopic);
    expect(normalizeEthiopic(ethiopic, { form: "NFD" })).toBe(ethiopic);
    // The compatibility forms leave Ethiopic alone too, but they aren't offered (see below).
    expect(ethiopic.normalize("NFKC")).toBe(ethiopic);
    expect(ethiopic.normalize("NFKD")).toBe(ethiopic);
  });

  it("keeps distinct syllables distinct, even where Amharic pronounces them alike", () => {
    const homophones = "ሀ ሐ ኀ ሰ ሠ አ ዐ ጸ ፀ";
    expect(normalizeEthiopic(homophones)).toBe(homophones);
  });

  it("applies canonical normalization to other text", () => {
    expect(normalizeEthiopic("cafe\u0301")).toBe("caf\u00e9");
    expect(normalizeEthiopic("caf\u00e9", { form: "NFD" })).toBe("cafe\u0301");
    // Compatibility characters stay as they are: NFKC would turn "ﬁ" into "fi" and "²" into "2".
    expect(normalizeEthiopic("ﬁ²")).toBe("ﬁ²");
  });

  it("repairs full stops typed as two wordspaces, only when asked", () => {
    expect(normalizeEthiopic("ሰላም፡፡")).toBe("ሰላም፡፡");
    expect(normalizeEthiopic("ሰላም፡፡ ጤና፡፡", { repairFullStops: true })).toBe("ሰላም። ጤና።");
    expect(normalizeEthiopic("ሰላም፡፡", { repairFullStops: false })).toBe("ሰላም፡፡");
  });

  it("rejects invalid options", () => {
    expect(() => normalizeEthiopic("x", { form: "NFKC" } as unknown as object)).toThrow(
      /form: must be one of "NFC", "NFD", got "NFKC"/,
    );
    expect(() => normalizeEthiopic("x", { repairFullStops: 1 } as unknown as object)).toThrow(
      ValidationError,
    );
    expect(() => normalizeEthiopic(3 as unknown as string)).toThrow(/text must be a string/);
  });
});

describe("repairFullStops", () => {
  it("replaces exactly two wordspaces, and nothing else", () => {
    expect(repairFullStops("ሰላም፡፡")).toBe("ሰላም።");
    expect(repairFullStops("ሰላም፡ዓለም")).toBe("ሰላም፡ዓለም");
    expect(repairFullStops("፡፡፡")).toBe("፡፡፡");
    expect(repairFullStops("ሀ፡፡ለ፡፡")).toBe("ሀ።ለ።");
    expect(repairFullStops("ሰላም::")).toBe("ሰላም::"); // ASCII colons are a different matter
    expect(() => repairFullStops(null as unknown as string)).toThrow(/got null/);
  });

  it("matches the lookbehind expression it replaced, which Safari before 16.4 can't parse", () => {
    const original = /(?<!፡)፡፡(?!፡)/g;
    const alphabet = ["፡", "፡", "ሀ", " ", "።"];
    let seed = 11;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31);
    for (let sample = 0; sample < 3000; sample++) {
      const length = 1 + (next() % 9);
      const text = Array.from({ length }, () => alphabet[next() % alphabet.length]).join("");
      expect(repairFullStops(text), JSON.stringify(text)).toBe(text.replace(original, "።"));
    }
  });
});
