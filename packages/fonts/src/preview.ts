import type { EthiopicBlockId } from "@ethiopic/core";
import { ETHIOPIC_BLOCKS, ETHIOPIC_RANGES, EthiopicError } from "@ethiopic/core";
import { intersectRanges } from "./coverage.js";

/** A run of sample text in one language, so previews can set `lang` on each part. */
export interface SampleSegment {
  /** BCP 47 tag for the `lang` attribute. */
  readonly lang: string;
  readonly text: string;
}

/** Text for font previews, with its source. */
export interface SampleText {
  readonly id: string;
  readonly label: string;
  readonly segments: readonly SampleSegment[];
  readonly source?: { readonly title: string; readonly url: string };
  readonly note?: string;
}

const UDHR_AM_SOURCE = {
  title: "Universal Declaration of Human Rights, Amharic (UDHR in XML project)",
  url: "https://efele.net/udhr/d/udhr_amh.txt",
} as const;

/** Article 1 in Amharic exactly as the source prints it, with ፡ (wordspace) between words. */
const UDHR_1_AM =
  "የሰው፡ልጅ፡ሁሉ፡ሲወለድ፡ነጻና፡በክብርና፡በመብትም፡እኩልነት፡ያለው፡ነው።፡የተፈጥሮ፡ማስተዋልና፡ሕሊና፡ስላለው፡አንዱ፡ሌላውን፡በወንድማማችነት፡መንፈስ፡መመልከት፡ይገባዋል።";

/** The same text with spaces between words, as most modern Amharic is set. */
const UDHR_1_AM_SPACED = UDHR_1_AM.replace(/።፡/g, "። ").replace(/፡/g, " ");

const UDHR_1_EN =
  "All human beings are born free and equal in dignity and rights. They are endowed with reason and conscience and should act towards one another in a spirit of brotherhood.";

/**
 * Sample texts for previews. Running text is real, sourced Amharic; there is no Tigrinya
 * sample yet because the available Unicode transcriptions of the UDHR in Tigrinya have
 * conversion errors (ኦ written for ኣ). Contributions from speakers, with a source, are welcome.
 */
export const SAMPLE_TEXTS: readonly SampleText[] = Object.freeze(
  [
    {
      id: "udhr-1-am",
      label: "Amharic: UDHR Article 1",
      segments: [{ lang: "am", text: UDHR_1_AM_SPACED }],
      source: UDHR_AM_SOURCE,
      note: "Spaces in place of the source's ፡ wordspace.",
    },
    {
      id: "udhr-1-am-wordspace",
      label: "Amharic with ፡ wordspace",
      segments: [{ lang: "am", text: UDHR_1_AM }],
      source: UDHR_AM_SOURCE,
    },
    {
      id: "mixed-am-en",
      label: "Amharic and English",
      segments: [
        { lang: "am", text: `አንቀጽ ፩ — ${UDHR_1_AM_SPACED}` },
        { lang: "en", text: ` (Article 1: ${UDHR_1_EN})` },
      ],
      source: {
        title: "Universal Declaration of Human Rights, Amharic and English",
        url: "https://www.ohchr.org/en/human-rights/universal-declaration/translations/english",
      },
    },
    {
      id: "udhr-1-en",
      label: "English: UDHR Article 1",
      segments: [{ lang: "en", text: UDHR_1_EN }],
      source: {
        title: "Universal Declaration of Human Rights, English",
        url: "https://www.ohchr.org/en/human-rights/universal-declaration/translations/english",
      },
      note: "For comparing the Latin and Ethiopic designs of a font.",
    },
    {
      id: "numerals",
      label: "Ethiopic and Arabic numerals",
      segments: [
        { lang: "am", text: "፩ ፪ ፫ ፬ ፭ ፮ ፯ ፰ ፱ ፲ ፳ ፴ ፵ ፶ ፷ ፸ ፹ ፺ ፻ ፼" },
        { lang: "am", text: "\n፲፱፻፹፬ = 1984 · ፳፻፲፰ = 2018" },
      ],
    },
    {
      id: "punctuation",
      label: "Ethiopic punctuation",
      segments: [{ lang: "am", text: "፠ ፡ ። ፣ ፤ ፥ ፦ ፧ ፨" }],
    },
  ].map((sample) => Object.freeze(sample)),
);

/** Finds a sample by id. */
export function getSampleText(id: string): SampleText | undefined {
  return SAMPLE_TEXTS.find((sample) => sample.id === id);
}

/** A sample's text with its segments joined. */
export function sampleToString(sample: SampleText): string {
  return sample.segments.map((segment) => segment.text).join("");
}

/**
 * Every assigned character of an Ethiopic block, in code point order: the grid a coverage
 * preview shows.
 *
 * @throws EthiopicError (`UNKNOWN_ID`) for an unknown block id.
 */
export function getBlockCharacters(blockId: EthiopicBlockId): string[] {
  const block = ETHIOPIC_BLOCKS.find((entry) => entry.id === blockId);
  if (!block) throw new EthiopicError("UNKNOWN_ID", `Unknown Ethiopic block "${blockId}".`);
  const characters: string[] = [];
  for (const range of intersectRanges([
    ETHIOPIC_RANGES,
    [{ start: block.start, end: block.end }],
  ])) {
    for (let codePoint = range.start; codePoint <= range.end; codePoint++) {
      characters.push(String.fromCodePoint(codePoint));
    }
  }
  return characters;
}
