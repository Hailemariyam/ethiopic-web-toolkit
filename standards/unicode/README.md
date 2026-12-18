# Ethiopic in Unicode

Reference for contributors. The data behind this page is in `packages/core/src/unicode/blocks.ts` (blocks and ranges) and `packages/text-utils/src/unicode/data.generated.ts` (names, categories, numeral values and chart groups, generated from UnicodeData.txt and NamesList.txt 17.0 by a script pinned by SHA-256). Tests compare both with the JavaScript engine's Unicode tables.

## Blocks

| Block               | Range           | Since | Assigned (Unicode 17.0) | Contents                                                     |
| ------------------- | --------------- | ----- | ----------------------- | ------------------------------------------------------------ |
| Ethiopic            | U+1200–U+137F   | 3.0   | 358                     | Core syllabary, combining marks, punctuation, numerals       |
| Ethiopic Supplement | U+1380–U+139F   | 4.1   | 26                      | Additional syllables (including Sebatbeit), tonal marks      |
| Ethiopic Extended   | U+2D80–U+2DDF   | 4.1   | 79                      | Additional syllables for other languages                     |
| Ethiopic Extended-A | U+AB00–U+AB2F   | 6.0   | 32                      | Additional syllables for other languages                     |
| Ethiopic Extended-B | U+1E7E0–U+1E7FF | 14.0  | 28                      | Additional syllables (including Gurage); **outside the BMP** |

The code charts name the languages each extension serves. Check there before adding a language's repertoire to the toolkit.

Together these hold 523 assigned code points, all with Script=Ethiopic. Every assigned code point in these blocks is Ethiopic. The gaps (for example U+1249 and U+124E–U+124F) are unassigned, and the toolkit treats them as non-Ethiopic.

Combining marks from other scripts are not Ethiopic, with one exception that Unicode's Script_Extensions property lists: **U+030E COMBINING DOUBLE VERTICAL LINE ABOVE**, which is used with Ethiopic.

### Consequences for code

- **Extended-B is astral.** U+1E7E0 and above take two UTF-16 code units, so `"𞟠".length === 2`. Count, slice and delete by code point (`toCodePoints`, `codePointLength`, `KeyboardEdit.deleteBefore`).
- **Font coverage depends on age.** A font made before Unicode 14.0 can't cover Extended-B, and one made before 6.0 can't cover Extended-A. The font catalog records coverage per block.

## Structure of the syllabary

Syllables are laid out in rows: one consonant per row, one vowel order per column. In the main block a row is eight code points: the seven orders, then a labialized (-wa) form or an unassigned slot.

| Order | Vowel         | Example (s row, U+1230) |
| ----- | ------------- | ----------------------- |
| 1st   | ä (e)         | ሰ U+1230                |
| 2nd   | u             | ሱ U+1231                |
| 3rd   | i             | ሲ U+1232                |
| 4th   | a             | ሳ U+1233                |
| 5th   | e (ē)         | ሴ U+1234                |
| 6th   | ə or no vowel | ስ U+1235                |
| 7th   | o             | ሶ U+1236                |
| 8th   | wa            | ሷ U+1237                |

The Unicode Standard (§19.1) defines this arrangement for U+1200–U+1357: a matrix of 43 consonant series crossed with 8 vowels. Labialized series such as ቈ (U+1248) have a row of their own, with gaps where an order doesn't exist, and some rows have no 8th form. Of the 344 cells, 323 are assigned.

`getSyllableOrder` in `@ethiopic/text-utils` relies on that definition. Its tests check every assigned syllable in the range against its Unicode name:

- Orders 1–7 end in A, U, I, AA, EE, E and O.
- The 8th ends in WA or OA, with one exception: U+131F ጟ is named ETHIOPIC SYLLABLE GGWAA.
- Each row has one consonant.

The extension blocks are arranged per language, not as one matrix, so the toolkit gives their syllables no order.

### Code chart groups

The code charts (NamesList.txt) group the characters under subheadings. In the extension blocks those name the languages the characters were encoded for:

| From   | Group                | From    | Group                       |
| ------ | -------------------- | ------- | --------------------------- |
| U+1200 | Syllables            | U+2D80  | Syllables for Me'en         |
| U+135D | Combining marks      | U+2D93  | Syllables for Blin          |
| U+1360 | Punctuation          | U+2DA0  | Syllables for Bench         |
| U+1369 | Digits               | U+2DC0  | Syllables for Gurage        |
| U+1372 | Numbers              | U+AB01  | Gamo-Gofa-Dawro and Basketo |
| U+1380 | Syllables for Gurage | U+AB11  | Gamo-Gofa-Dawro             |
| U+1390 | Tonal marks          | U+AB20  | Gumuz                       |
|        |                      | U+1E7E0 | Syllables for Gurage        |

A group says what a character was encoded for, not which languages use it.

## Combining marks

| Code point | Name                                                |
| ---------- | --------------------------------------------------- |
| U+135D     | ETHIOPIC COMBINING GEMINATION AND VOWEL LENGTH MARK |
| U+135E     | ETHIOPIC COMBINING VOWEL LENGTH MARK                |
| U+135F     | ETHIOPIC COMBINING GEMINATION MARK                  |

These are nonspacing marks (Mn). Text processing must keep them attached to the syllable before them: deleting or slicing between the two corrupts the text.

## Punctuation

| Char | Code point | Name                         |
| ---- | ---------- | ---------------------------- |
| ፠    | U+1360     | ETHIOPIC SECTION MARK        |
| ፡    | U+1361     | ETHIOPIC WORDSPACE           |
| ።    | U+1362     | ETHIOPIC FULL STOP           |
| ፣    | U+1363     | ETHIOPIC COMMA               |
| ፤    | U+1364     | ETHIOPIC SEMICOLON           |
| ፥    | U+1365     | ETHIOPIC COLON               |
| ፦    | U+1366     | ETHIOPIC PREFACE COLON       |
| ፧    | U+1367     | ETHIOPIC QUESTION MARK       |
| ፨    | U+1368     | ETHIOPIC PARAGRAPH SEPARATOR |

The traditional word separator is ፡; in modern usage a space is becoming common (The Unicode Standard, §19.1). Segmentation must treat both as word boundaries. W3C's [Ethiopic Layout Requirements](https://www.w3.org/TR/elreq/) (ELREQ, Working Draft of 26 May 2020) describe how the marks are used:

- Two wordspaces in a row "must be interpreted as an Ethiopic Full Stop" (§2.3.6), and a sequence of exactly two may be converted to ። (§2.3.7). `repairFullStops` does that conversion, and sentence segmentation treats ፡፡ as a full stop.
- In modern writing "?" is preferred to ፧. ¡ appears at the end of a sentence and denotes sarcasm.
- Abbreviations use "/" between the first and final letters (ዶ/ር) or "." (ዓ.ም.), so a period inside Ethiopic text doesn't end a sentence.
- A line may start neither with a wordspace (§2.3.6) nor with terminal punctuation such as ። ? ! (§3.1). Browsers apply the Unicode line breaking rules; see [standards/typography](../typography/README.md).

## Numerals

| Range         | Values      |
| ------------- | ----------- |
| U+1369–U+1371 | ፩–፱ (1–9)   |
| U+1372–U+137A | ፲–፺ (10–90) |
| U+137B        | ፻ (100)     |
| U+137C        | ፼ (10,000)  |

Ethiopic numerals have General Category **No** (other number), not Nd (decimal digit). The system has no zero and isn't positional: 1984 is ፲፱፻፹፬ (10+9, ×100, 80+4). Regular expressions with `\d`, `parseInt` and `Intl.NumberFormat` digit settings don't apply. JavaScript engines have no Ethiopic number formatting: `Intl.NumberFormat("am-u-nu-ethi")` falls back to Western digits.

`@ethiopic/text-utils` converts in both directions with the algorithm of CSS Counter Styles Level 3 (§7.2, `ethiopic-numeric`), which browsers also use for `list-style-type: ethiopic-numeric`. Its tests check it against an evaluator of CLDR's `%ethiopic` number rules (CLDR 48) for every number from 1 to 100,000 and for 20,000 more below 10¹⁸. ፼ multiplies everything before it: 1,000,000 is ፻፼ and 100,030,000 is ፼፫፼.

## Tonal marks

U+1390–U+1399 (Ethiopic Supplement) are tonal marks (General Category So, other symbol), "intended for use with a multiline scored layout" (NamesList.txt).

## Normalization

No Ethiopic character has a canonical or compatibility decomposition: all 523 are unchanged by NFC, NFD, NFKC and NFKD (tested). Normalization therefore only affects the other characters in a text. The toolkit's `normalizeEthiopic` applies NFC (or NFD) and never folds distinct syllables that sound alike in Amharic (ሀ ሐ ኀ, ሰ ሠ, አ ዐ, ጸ ፀ): they are separate characters with separate spellings.

## References

- [Unicode code charts: Ethiopic blocks](https://www.unicode.org/charts/)
- [The Unicode Standard, chapter 19: Africa (Ethiopic)](https://www.unicode.org/versions/latest/)
- [W3C Ethiopic Layout Requirements](https://www.w3.org/TR/elreq/) (Working Draft, 26 May 2020)
- [Unicode Character Database 17.0](https://www.unicode.org/Public/17.0.0/ucd/): UnicodeData.txt, NamesList.txt
- [CSS Counter Styles Level 3, §7.2](https://www.w3.org/TR/css-counter-styles-3/)
- [CLDR rule-based number formatting](https://unicode.org/reports/tr35/tr35-numbers.html), `common/rbnf/root.xml` (release 48)
- [UAX #29, Unicode Text Segmentation](https://www.unicode.org/reports/tr29/) (grapheme clusters; word rules for apostrophes, periods and digit separators)
- The Unicode Standard, §3.6 (D50 graphic character, D57 defective combining character sequence)
