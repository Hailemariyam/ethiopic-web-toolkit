import { describe, expect, it } from "vitest";
import { countWords, segmentWords, splitWords } from "./words.js";

describe("word segmentation", () => {
  it("separates words at spaces, wordspaces and Ethiopic punctuation", () => {
    expect(splitWords("ሰላም፡ዓለም። ጤና ይስጥልኝ፣ ኢትዮጵያ፤ኤርትራ፥ሀ፦ለ፧")).toEqual([
      "ሰላም",
      "ዓለም",
      "ጤና",
      "ይስጥልኝ",
      "ኢትዮጵያ",
      "ኤርትራ",
      "ሀ",
      "ለ",
    ]);
  });

  it("keeps a number in Ethiopic numerals together", () => {
    expect(segmentWords("፲፱፻፹፬ ዓ.ም.")).toEqual([
      { text: "፲፱፻፹፬", index: 0, kind: "number" },
      { text: " ", index: 5, kind: "separator" },
      { text: "ዓ.ም.", index: 6, kind: "word" },
    ]);
    expect(splitWords("በ፲፱፻፹፬")).toEqual(["በ፲፱፻፹፬"]);
  });

  it("keeps Ethiopic abbreviations whole", () => {
    expect(splitWords("ዶ/ር ዓለሙ ት/ቤት ሄደ")).toEqual(["ዶ/ር", "ዓለሙ", "ት/ቤት", "ሄደ"]);
    expect(splitWords("ዓ.ም. ነው")).toEqual(["ዓ.ም.", "ነው"]);
    expect(splitWords("e.g. this")).toEqual(["e.g.", "this"]);
  });

  it("follows Unicode word boundaries for apostrophes, periods and digit separators", () => {
    expect(splitWords("don't stop")).toEqual(["don't", "stop"]);
    expect(splitWords("it’s 3.5 or 1,000.")).toEqual(["it’s", "3.5", "or", "1,000"]);
    expect(splitWords("and/or")).toEqual(["and", "or"]); // "/" joins Ethiopic letters only
    expect(splitWords("end. Next")).toEqual(["end", "Next"]);
    expect(splitWords("'quoted'")).toEqual(["quoted"]);
    expect(splitWords("snake_case")).toEqual(["snake_case"]);
  });

  it("keeps combining marks and astral syllables in their words", () => {
    expect(splitWords("ሰ፟ላም \u{1e7e0}\u{1e7e1}")).toEqual(["ሰ፟ላም", "\u{1e7e0}\u{1e7e1}"]);
    const segments = segmentWords("\u{1e7e0} ሀ");
    expect(segments.map((segment) => segment.index)).toEqual([0, 2, 3]);
  });

  it("gives back the original text when the segments are joined", () => {
    const text = " ሰላም፡፡ ‘hello’ — 2026, ፲፱፻፹፬!\n";
    const segments = segmentWords(text);
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
    for (const segment of segments) {
      expect(text.slice(segment.index, segment.index + segment.text.length)).toBe(segment.text);
    }
  });

  it("counts words", () => {
    expect(countWords("ሰላም፡ዓለም። 2026")).toBe(3);
    expect(countWords("")).toBe(0);
    expect(countWords(" ። ")).toBe(0);
    expect(() => countWords(1 as unknown as string)).toThrow(/must be a string/);
  });
});
