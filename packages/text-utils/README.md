# @ethiopic/text-utils

Unicode utilities for Ethiopic text: detection, character information, validation, lossless normalization, Ethiopic numerals, word and sentence segmentation, script runs and grapheme-safe string helpers. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Built on the Unicode data, not on guesses.** Names, categories, numeral values and code chart groups come from the Unicode 17.0 Character Database through a generator pinned by SHA-256. Tests check them against the JavaScript engine's own Unicode tables.
- **Never destructive.** Normalization is canonical (NFC or NFD) and never merges distinct letters such as ሀ, ሐ and ኀ.
- **Ethiopic-aware segmentation.** A number in Ethiopic numerals (፲፱፻፹፬) stays one token, abbreviations (ዓ.ም., ዶ/ር) stay whole, and two wordspaces (፡፡) end a sentence. `Intl.Segmenter` does none of these.
- **Ethiopic numerals in both directions,** following the CSS Counter Styles algorithm and checked against CLDR's rules for every number up to 100,000 and 20,000 more below 10¹⁸.
- **Runs anywhere.** No DOM, no network, no dependencies but `@ethiopic/core`. ESM, tree-shakeable. In browsers it needs Chrome and Edge 85, Firefox 79 or Safari 14 ([browser support](../../docs/browser-support.md)).

```sh
pnpm add @ethiopic/text-utils
```

The [text utilities guide](../../docs/text-utils.md) explains the Unicode background. The [playground's Unicode page](../../apps/playground) inspects any text with these functions.

## Detection

```ts
import { containsEthiopic, getEthiopicCharacters, isEthiopic } from "@ethiopic/text-utils";

containsEthiopic("Hello ሰላም"); // true
isEthiopic("ሰላም 2026!"); // true: spaces, digits and shared punctuation don't count
isEthiopic("ሰላም hello"); // false: Latin letters
getEthiopicCharacters("ሰላም, world።"); // ["ሰ", "ላ", "ም", "።"]
```

| Function                        | Returns                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| `containsEthiopic(text)`        | Whether the text has at least one Ethiopic character                                          |
| `isEthiopic(text)`              | Whether the text is Ethiopic: Ethiopic characters, plus only characters shared by all scripts |
| `getEthiopicCharacters(text)`   | The Ethiopic characters, in order, repeats included                                           |
| `countEthiopicCharacters(text)` | How many there are                                                                            |
| `isEthiopicCharacter(char)`     | Whether one character (or code point number) is an assigned Ethiopic character                |
| `analyzeScripts(text)`          | Characters per script (`ethiopic`, `latin`, `other`, `common`), the dominant script, a ratio  |
| `getScriptRuns(text, options?)` | The text split into runs of one script, each optionally with a language tag                   |

"Ethiopic" means the 523 assigned code points with Unicode Script=Ethiopic, in five blocks. Unassigned code points inside those blocks (such as U+1249) are not Ethiopic.

### Script runs and languages

Mixed text needs a `lang` per language, so that the browser picks the right font and line breaking. `getScriptRuns` finds the runs. The text can't tell which Ethiopic-script language it is in, so you supply the tags:

```ts
import { getScriptRuns } from "@ethiopic/text-utils";

getScriptRuns("ሰላም hello!", { languages: { ethiopic: "am", latin: "en" } });
// [{ script: "ethiopic", text: "ሰላም ", index: 0, lang: "am" },
//  { script: "latin", text: "hello!", index: 4, lang: "en" }]
```

Spaces, digits and punctuation join the run before them. `index` is a UTF-16 offset, as `String.prototype.slice` counts. Render the runs with your framework's text nodes, not as an HTML string.

## Character information

```ts
import { getEthiopicCharacterInfo, getSyllableSeries, toSyllableOrder } from "@ethiopic/text-utils";

getEthiopicCharacterInfo("ሷ");
// { character: "ሷ", codePoint: 0x1237, name: "ETHIOPIC SYLLABLE SWA", generalCategory: "Lo",
//   kind: "syllable", block: "ethiopic", chartGroup: "Syllables", order: 8 }
getEthiopicCharacterInfo("፼");
// { …, name: "ETHIOPIC NUMBER TEN THOUSAND", kind: "number", chartGroup: "Numbers", numericValue: 10000 }

getSyllableSeries("ሳ"); // ["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"]
toSyllableOrder("ሰ", 6); // "ስ"
```

| Function                                         | Returns                                                                                                        |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `getEthiopicCharacterInfo(char)`                 | Name, General_Category, kind, block, code chart group, and the numeral value or vowel order where there is one |
| `getEthiopicCharacterKind(char)`                 | `syllable`, `combining-mark`, `punctuation`, `digit` (፩–፱), `number` (፲–፼) or `tonal-mark`                     |
| `isEthiopicSyllable`, `isEthiopicPunctuation`, … | One predicate per kind; `isEthiopicNumeral` covers digits and numbers                                          |
| `getEthiopicNumeralValue(char)`                  | The value of one numeral character: ፱ is 9, ፻ is 100                                                           |
| `getSyllableOrder(char)`                         | The vowel order, 1–8, of a syllable in U+1200–U+1357                                                           |
| `getSyllableSeries(char)`                        | The 8 syllables of its consonant series, `undefined` where the series has a gap                                |
| `toSyllableOrder(char, order)`                   | The same consonant with another vowel order                                                                    |
| `getGeneralCategory(char)`                       | The General_Category of any character, from the engine's Unicode data                                          |

Every function takes one character (a string of exactly one code point) or a code point number, and returns `undefined` for anything else.

**Vowel orders.** The Unicode Standard (§19.1) arranges U+1200–U+1357 as 43 consonant series of 8 code points, one per vowel order. A labialized series such as ቈ ቊ ቋ ቌ ቍ is a series of its own, with gaps. The extension blocks are arranged per language, so their syllables have no order here. **Chart groups** are the subheadings of the Unicode code charts. In the extension blocks they name the languages the characters were encoded for ("Syllables for Blin", "Gumuz"). Other languages may use the same characters, so a chart group is a hint, not a language identification.

## Validation

```ts
import { validateEthiopicText } from "@ethiopic/text-utils";

validateEthiopicText("ሰላም቉፡፡");
// [{ code: "unassigned-ethiopic", severity: "warning", index: 3, length: 1, codePoint: 0x1249,
//    message: "U+1249 is in an Ethiopic block but unassigned in Unicode 17.0." },
//  { code: "split-full-stop", severity: "info", index: 4, length: 2, codePoint: 0x1361,
//    message: "Two wordspaces (፡፡) stand for a full stop (።)." }]
```

| Code                           | Severity | Found                                                                                 |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------- |
| `lone-surrogate`               | error    | Half of a UTF-16 surrogate pair, often from cutting text inside an astral character   |
| `noncharacter`                 | error    | U+FDD0–U+FDEF and code points ending in FFFE or FFFF                                  |
| `unassigned-ethiopic`          | warning  | An unassigned code point inside an Ethiopic block                                     |
| `private-use`                  | warning  | A private use character, which only a particular font or system gives a meaning       |
| `control`                      | warning  | A control character other than tab, line feed and carriage return                     |
| `defective-combining-sequence` | warning  | A combining mark with no base character (Unicode D57), such as a mark after a newline |
| `split-full-stop`              | info     | Two wordspaces (፡፡), which stand for a full stop                                      |

Validation reports. It never changes the text.

## Normalization

```ts
import { normalizeEthiopic } from "@ethiopic/text-utils";

normalizeEthiopic(text); // NFC
normalizeEthiopic("ሰላም፡፡", { repairFullStops: true }); // "ሰላም።"
```

| Option            | Default | Meaning                                                                        |
| ----------------- | ------- | ------------------------------------------------------------------------------ |
| `form`            | `"NFC"` | `"NFC"` or `"NFD"`. Both are canonical and keep the meaning of the text        |
| `repairFullStops` | `false` | Replace each pair of wordspaces (፡፡) with ። (W3C Ethiopic Layout Requirements) |

Normalization never changes an Ethiopic character: Ethiopic has no decompositions. It also never folds letters that sound alike in Amharic (ሀ ሐ ኀ, ሰ ሠ, አ ዐ, ጸ ፀ). They are different letters with different spellings, and other languages pronounce them differently. Fold them in a search index if you need to, never in stored text. The compatibility forms NFKC and NFKD are not offered: they lose distinctions.

## Ethiopic numerals

```ts
import {
  formatEthiopicNumber,
  parseEthiopicNumber,
  toEthiopicNumerals,
  fromEthiopicNumerals,
} from "@ethiopic/text-utils";

formatEthiopicNumber(1984); // "፲፱፻፹፬"
parseEthiopicNumber("፲፱፻፹፬"); // 1984
toEthiopicNumerals("በ2026 ዓ.ም."); // "በ፳፻፳፮ ዓ.ም."
fromEthiopicNumerals("ገጽ ፲፪"); // "ገጽ 12"
```

| Function                                | Does                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| `formatEthiopicNumber(value)`           | Writes a whole number ≥ 1 (a safe integer, or a bigint of any size)                         |
| `parseEthiopicNumber(text, { strict })` | Reads one; `undefined` if `text` isn't a number. Strict by default: canonical spelling only |
| `parseEthiopicBigInt(text, { strict })` | The same, for numbers beyond `Number.MAX_SAFE_INTEGER`                                      |
| `isEthiopicNumber(text)`                | Whether `text` is a canonically written number                                              |
| `findEthiopicNumbers(text)`             | Every run of numerals in the text, with its position and value                              |
| `toEthiopicNumerals(text)`              | Rewrites whole ASCII numbers as Ethiopic numerals                                           |
| `fromEthiopicNumerals(text)`            | Rewrites Ethiopic numbers with ASCII digits                                                 |

The system has no zero and no place value: a number is a sum of powers of 100, each with a coefficient of 1–99. In 1984 = 19 × 100 + 84, ፲፱ is 19, ፻ is the hundred and ፹፬ is 84. ፼ is 10,000 and multiplies everything before it, so 1,000,000 is ፻፼. `toEthiopicNumerals` leaves 0, numbers with leading zeros, and decimal or digit-grouped numbers (`3.5`, `1,000`) alone, because Ethiopic numerals can't write them.

The lenient mode (`strict: false`) also reads well-formed non-canonical spellings such as ፩፻ (canonically ፻). It still rejects malformed ones such as ፩፪.

## Words and sentences

```ts
import { splitSentences, splitWords } from "@ethiopic/text-utils";

splitWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // ["ሰላም", "ዓለም", "በ፲፱፻፹፬", "ዓ.ም."]
splitSentences("ሰላም ነው። ደህና ነህ? አዎ፡፡ጤና"); // ["ሰላም ነው።", "ደህና ነህ?", "አዎ፡፡", "ጤና"]
```

`segmentWords` and `segmentSentences` return every segment with its `index`, separators included, so joining them gives back the text. `countWords` counts words and numbers.

- **Words** are letters with their marks and numerals. The wordspace ፡ separates words, as a space does. An apostrophe or period between letters (don't, ዓ.ም.), a period or comma between digits (3.5, 1,000), and a slash between Ethiopic letters (ዶ/ር, ት/ቤት) stay inside the word. An abbreviation keeps its final period.
- **Sentences** end after ። ፧ ፨ ? ! ¡ ‼ ⁇ ⁈ ⁉, after exactly two wordspaces (፡፡), and at a line break. A period doesn't end a sentence by default, because Ethiopic writing uses it for abbreviations such as ዓ.ም. Pass `{ periodEndsSentence: true }` for text with Latin sentences.

## Grapheme-safe strings

A syllable with a combining mark (ሰ፟) is two code points but one character to the reader. These functions count and cut by user-perceived character (grapheme cluster), so they never separate the two:

```ts
import { countGraphemes, sliceGraphemes, truncateText } from "@ethiopic/text-utils";

countGraphemes("ሰ፟ላም"); // 3 ("ሰ፟ላም".length is 4)
sliceGraphemes("ሰ፟ላም", 0, 1); // "ሰ፟"
truncateText("ሰላም፡ዓለም", 5); // "ሰላም…": also drops the wordspace before the ellipsis
```

They use `Intl.Segmenter` where the platform has it. Elsewhere they keep each character together with the combining marks after it, which covers Ethiopic text.

## Errors

Functions that take text throw `EthiopicError` (code `INVALID_VALUE`) when it isn't a string. Invalid options throw `ValidationError`, which lists every problem. `formatEthiopicNumber` throws for 0, negative numbers, fractions and unsafe integers. `parseEthiopicNumber` throws for values beyond `Number.MAX_SAFE_INTEGER`; use `parseEthiopicBigInt` for those. Functions that classify a character return `undefined` instead of throwing.

## Security

The package reads strings and returns strings, arrays and plain frozen objects. It never builds HTML, never evaluates text, and makes no network requests.

## Unicode version

The data follows Unicode 17.0 (`UCD_VERSION`). To update it, change the version and the SHA-256 hashes in `scripts/generate-unicode-data.mjs` and run `pnpm --filter @ethiopic/text-utils unicode`. `unicode:check` fails if the checked-in data differs from what the generator writes.
