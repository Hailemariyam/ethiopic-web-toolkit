/**
 * Text for the typography preview: the opening of the Universal Declaration of Human Rights in
 * Amharic and English, copied exactly from the UDHR in XML project's plain-text files.
 * `sample.test.ts` checks the strings; only the separators are changed for display.
 */

export interface Source {
  readonly title: string;
  readonly url: string;
}

export const AMHARIC_SOURCE: Source = {
  title: "Universal Declaration of Human Rights, Amharic (UDHR in XML project)",
  url: "https://efele.net/udhr/d/udhr_amh.txt",
};

export const ENGLISH_SOURCE: Source = {
  title: "Universal Declaration of Human Rights, English (UDHR in XML project)",
  url: "https://efele.net/udhr/d/udhr_eng.txt",
};

/** Amharic lines as the source prints them, with ፡ (wordspace) between words. */
export const AMHARIC = Object.freeze({
  /** "Some methods to help teach about human rights." */
  title: "ስለሰብአዊ፡መብቶች፡ለማስተማር፡ የሚረዱ፡አንዳንድ፡ዘዴዎች።",
  /** "Prepared by UNESCO, translated by the Ethiopian National Commission." */
  credit: "በዩኔስኮ፡ተዘጋጅቶ፡በኢትዮጵያ፡ብሄራዊ፡ኮሚሽን፡ተተረጎመ",
  article1Heading: "አንቀጽ፡፩፤",
  article1:
    "የሰው፡ልጅ፡ሁሉ፡ሲወለድ፡ነጻና፡በክብርና፡በመብትም፡እኩልነት፡ያለው፡ነው።፡የተፈጥሮ፡ማስተዋልና፡ሕሊና፡ስላለው፡አንዱ፡ሌላውን፡በወንድማማችነት፡መንፈስ፡መመልከት፡ይገባዋል።",
  article3Heading: "አንቀጽ፡፫፤",
  article3: "እያንዳንዱ፡ሰው፡የመኖር፣፡በነጻነትና፡በሰላም፡የመኖሩ፡መጠበቅ፡መብት፡አለው።",
});

export const ENGLISH = Object.freeze({
  article1:
    "All human beings are born free and equal in dignity and rights. They are endowed with reason and conscience and should act towards one another in a spirit of brotherhood.",
  article3: "Everyone has the right to life, liberty and the security of person.",
});

/**
 * The text with spaces between words, as most modern Amharic is set: wordspaces become spaces
 * (after punctuation they are dropped), and runs of spaces collapse.
 */
export function spaced(text: string): string {
  return text
    .replace(/([።፣፤])፡/g, "$1 ")
    .replace(/፡/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** An article heading without the source's trailing ፤ separator: "አንቀጽ ፩". */
export function heading(text: string): string {
  return spaced(text).replace(/፤$/, "");
}

/** Words in a text: separated by wordspaces, spaces or both. */
export function countWords(text: string): number {
  return text.split(/[፡\s]+/u).filter((word) => /\p{L}/u.test(word)).length;
}

/** Ethiopic and Arabic numerals side by side, from @ethiopic/fonts' numerals sample. */
export const NUMERALS = "፲፱፻፹፬ = 1984 · ፳፻፲፰ = 2018";
