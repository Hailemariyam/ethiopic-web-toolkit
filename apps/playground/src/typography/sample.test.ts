import { getSampleText, sampleToString } from "@ethiopic/fonts";
import { describe, expect, it } from "vitest";

import { AMHARIC, countWords, ENGLISH, heading, NUMERALS, spaced } from "./sample.js";

describe("typography sample text", () => {
  it("matches the UDHR text @ethiopic/fonts uses, from the same source", () => {
    const wordspace = getSampleText("udhr-1-am-wordspace");
    const english = getSampleText("udhr-1-en");
    const amharic = getSampleText("udhr-1-am");
    expect(wordspace && sampleToString(wordspace)).toBe(AMHARIC.article1);
    expect(english && sampleToString(english)).toBe(ENGLISH.article1);
    expect(amharic && sampleToString(amharic)).toBe(spaced(AMHARIC.article1));
    expect(
      sampleToString(getSampleText("numerals") ?? { id: "", label: "", segments: [] }),
    ).toContain(NUMERALS);
  });

  it("uses only Ethiopic letters and punctuation in the Amharic lines", () => {
    for (const [key, text] of Object.entries(AMHARIC)) {
      expect(/^[ሀ-፿ ]+$/u.test(text), key).toBe(true);
    }
  });

  it("swaps wordspaces for spaces", () => {
    expect(spaced(AMHARIC.article3)).toBe("እያንዳንዱ ሰው የመኖር፣ በነጻነትና በሰላም የመኖሩ መጠበቅ መብት አለው።");
    // The source's title has a space after a wordspace; it collapses to one.
    expect(spaced(AMHARIC.title)).toBe("ስለሰብአዊ መብቶች ለማስተማር የሚረዱ አንዳንድ ዘዴዎች።");
    expect(spaced(AMHARIC.article1)).not.toMatch(/፡| {2}/);
    expect(heading(AMHARIC.article1Heading)).toBe("አንቀጽ ፩");
    expect(heading(AMHARIC.article3Heading)).toBe("አንቀጽ ፫");
  });

  it("counts words with either separator", () => {
    expect(countWords(AMHARIC.article1)).toBe(AMHARIC.article1.split("፡").length);
    expect(countWords(spaced(AMHARIC.article1))).toBe(countWords(AMHARIC.article1));
    expect(countWords(ENGLISH.article1)).toBe(ENGLISH.article1.split(" ").length);
    expect(countWords(ENGLISH.article3)).toBe(12);
    expect(countWords(" ፡ ")).toBe(0);
  });
});
