import { ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { segmentSentences, splitSentences } from "./sentences.js";

describe("sentence segmentation", () => {
  it("ends sentences at Ethiopic and modern terminators", () => {
    expect(splitSentences("ሰላም ነው። ደህና ነህ? አዎ! እሺ፧ በቃ፨ ቀጣይ")).toEqual([
      "ሰላም ነው።",
      "ደህና ነህ?",
      "አዎ!",
      "እሺ፧",
      "በቃ፨",
      "ቀጣይ",
    ]);
    expect(splitSentences("እውነት¡ ሌላ")).toEqual(["እውነት¡", "ሌላ"]);
  });

  it("treats exactly two wordspaces as a full stop", () => {
    expect(splitSentences("ሰላም፡ነው፡፡ጤና፡ይስጥልኝ፡፡")).toEqual(["ሰላም፡ነው፡፡", "ጤና፡ይስጥልኝ፡፡"]);
    expect(splitSentences("ሀ፡፡፡ለ")).toEqual(["ሀ፡፡፡ለ"]);
  });

  it("doesn't end a sentence at a period unless asked", () => {
    expect(splitSentences("በ2026 ዓ.ም. ተወለደ። ሌላ")).toEqual(["በ2026 ዓ.ም. ተወለደ።", "ሌላ"]);
    expect(splitSentences("One. Two 3.5. Three", { periodEndsSentence: true })).toEqual([
      "One.",
      "Two 3.5.",
      "Three",
    ]);
    expect(splitSentences("Done.", { periodEndsSentence: true })).toEqual(["Done."]);
  });

  it("keeps closing quotes and repeated terminators with their sentence", () => {
    expect(splitSentences("እሱ «መጣሁ።» አለ። ምን?! ቀጣይ")).toEqual(["እሱ «መጣሁ።»", "አለ።", "ምን?!", "ቀጣይ"]);
    expect(splitSentences("(ሰላም።) ሌላ")).toEqual(["(ሰላም።)", "ሌላ"]);
  });

  it("ends a sentence at a line break", () => {
    expect(splitSentences("ርዕስ\nጽሑፍ ነው።\r\nሌላ መስመር")).toEqual(["ርዕስ", "ጽሑፍ ነው።", "ሌላ", "መስመር"]);
    expect(splitSentences("ሀ\n\n\nለ")).toEqual(["ሀ", "ለ"]);
  });

  it("gives back the original text when the segments are joined", () => {
    const text = "  ሰላም ነው።  ደህና?\n\nመጨረሻ ";
    const segments = segmentSentences(text);
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
    expect(segments).toEqual([
      { text: "  ሰላም ነው።  ", index: 0 },
      { text: "ደህና?\n\n", index: 11 },
      { text: "መጨረሻ ", index: 17 },
    ]);
    expect(segmentSentences("")).toEqual([]);
    expect(splitSentences("   ")).toEqual([]);
  });

  it("rejects invalid options", () => {
    expect(() => splitSentences("x", { periodEndsSentence: "yes" } as unknown as object)).toThrow(
      ValidationError,
    );
    expect(() => splitSentences(null as unknown as string)).toThrow(/must be a string/);
  });
});
