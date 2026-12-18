# Working with Ethiopic text

A guide for developers who store, check, search or display Ethiopic text. The functions are in [`@ethiopic/text-utils`](../packages/text-utils/README.md), and the Unicode facts behind them are in [standards/unicode](../standards/unicode/README.md).

## What makes Ethiopic text different

- **A letter is a syllable.** Each character is a consonant with a vowel: ሰ se, ሱ su, ሲ si, ሳ sa, ሴ sē, ስ s(ə), ሶ so. Unicode encodes every syllable as its own code point, 481 in all.
- **Some characters take two UTF-16 code units.** Ethiopic Extended-B (U+1E7E0–U+1E7FF, syllables for Gurage languages) is outside the Basic Multilingual Plane, so `"𞟠".length` is 2. Slicing by `.length` can cut such a character in half.
- **Some characters are two code points.** The combining marks U+135D–U+135F sit on the syllable before them (ሰ፟). Cutting between the two corrupts the text.
- **Words may be separated by ፡.** The traditional word separator is ETHIOPIC WORDSPACE (፡). In modern text a space is becoming common (The Unicode Standard, §19.1).
- **Numerals aren't digits.** ፩–፼ have no zero and no place value, and they aren't decimal digits to regular expressions (`\d`), `parseInt` or `Intl.NumberFormat`.
- **The full stop is ።.** It is often typed as two wordspaces (፡፡), which W3C's [Ethiopic Layout Requirements](https://www.w3.org/TR/elreq/) say must be read as ።. The Latin period marks abbreviations such as ዓ.ም. (the Ethiopian calendar's "year of mercy").

## Checking form input

To require an Ethiopic name, use `isEthiopic`. It accepts Ethiopic letters together with spaces and shared punctuation, and rejects Latin letters:

```ts
import { isEthiopic, normalizeEthiopic, validateEthiopicText } from "@ethiopic/text-utils";

function checkName(input: string): string | undefined {
  const name = normalizeEthiopic(input.trim());
  if (!isEthiopic(name)) return "Please write your name in Ethiopic script.";
  if (validateEthiopicText(name).some((issue) => issue.severity !== "info")) {
    return "The name contains characters that can't be stored.";
  }
  return undefined;
}
```

`validateEthiopicText` finds what can break storage or display: lone surrogates, noncharacters, private use characters (text that depends on one particular font), unassigned code points inside the Ethiopic blocks, and combining marks with nothing to attach to.

## Length limits

Count what the reader sees, not UTF-16 code units:

```ts
import { countGraphemes, truncateText } from "@ethiopic/text-utils";

countGraphemes("ሰ፟ላም"); // 3, although "ሰ፟ላም".length is 4
truncateText(title, 40); // never separates a syllable from its mark
```

A database column limit is a different matter. It usually counts bytes or code points, and each Ethiopic character takes 3 bytes in UTF-8 (4 for Extended-B).

## Storing and searching

Store text as the user wrote it, normalized to NFC: `normalizeEthiopic(text)`. Ethiopic characters have no decompositions, so normalization only affects other characters in the text, such as accented Latin letters.

Don't fold similar-sounding letters in stored text. Amharic pronounces ሀ, ሐ and ኀ alike, and also ሰ and ሠ, አ and ዐ, ጸ and ፀ. But they are different letters with established spellings, and Tigrinya and Ge'ez pronounce some of them differently. A search index may fold them to match more spellings. That is a decision for each application and language, so the toolkit doesn't make it for you.

To turn ፡፡ into ። before storing, pass `normalizeEthiopic(text, { repairFullStops: true })`.

## Numbers and dates

Western digits are common in modern Ethiopic text. Ethiopic numerals are still used, for example for years and page numbers (W3C Ethiopic Layout Requirements, §2.6):

```ts
import { formatEthiopicNumber, toEthiopicNumerals } from "@ethiopic/text-utils";

formatEthiopicNumber(2018); // "፳፻፲፰"
toEthiopicNumerals("ገጽ 12 ከ 340"); // "ገጽ ፲፪ ከ ፫፻፵"
```

CSS can number lists the same way, with `list-style-type: ethiopic-numeric`. That uses the same algorithm (CSS Counter Styles Level 3, §7.2), so the toolkit and the browser agree.

The toolkit doesn't convert calendar dates: an Ethiopian calendar year differs from the Gregorian year, and converting dates is outside its scope.

## Mixed Ethiopic and Latin text

Give each language its own `lang`, so that the browser uses the right font and line breaking and screen readers the right voice. `getScriptRuns` splits the text. Build the elements yourself, which keeps user text out of HTML strings:

```ts
import { getScriptRuns } from "@ethiopic/text-utils";

function renderMixed(container: HTMLElement, text: string): void {
  for (const run of getScriptRuns(text, { languages: { ethiopic: "am", latin: "en" } })) {
    const span = document.createElement("span");
    if (run.lang) span.lang = run.lang;
    span.textContent = run.text;
    container.append(span);
  }
}
```

The text can't tell Amharic from Tigrinya or any other Ethiopic-script language. The language tag has to come from the page, the content's metadata or the user.

## Words and sentences

`Intl.Segmenter` follows Unicode's general rules. For Ethiopic, those split ፲፱፻፹፬ into five pieces, cut ዓ.ም. in two, and don't end a sentence at ፡፡. Use `splitWords` and `splitSentences` instead:

```ts
import { countWords, splitSentences } from "@ethiopic/text-utils";

countWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // 4
splitSentences("ሰላም ነው። ደህና ነህ? አዎ፡፡ጤና"); // ["ሰላም ነው።", "ደህና ነህ?", "አዎ፡፡", "ጤና"]
```

Both work by characters and punctuation alone. They don't know Amharic grammar. In particular, they don't split clitics such as the prefix በ ("in") from the word it is attached to.

## Inspecting characters

`getEthiopicCharacterInfo` gives the Unicode name, category, block and code chart group of a character, and its vowel order or numeral value where it has one. The playground's Unicode page shows it for any text you type or paste.

```ts
import { getEthiopicCharacterInfo, toSyllableOrder } from "@ethiopic/text-utils";

getEthiopicCharacterInfo("ቋ")?.name; // "ETHIOPIC SYLLABLE QWAA"
toSyllableOrder("ቀ", 6); // "ቅ"
```
