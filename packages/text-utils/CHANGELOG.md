# @ethiopic/text-utils

## 0.1.0

### Minor Changes

- First release of `@ethiopic/text-utils`: Ethiopic detection (`containsEthiopic`, `isEthiopic`, `getEthiopicCharacters`), script analysis and script runs with language tags, character information from the Unicode 17.0 Character Database (names, General_Category, kinds, code chart groups, numeral values, vowel orders of the syllable matrix), text validation (lone surrogates, noncharacters, unassigned Ethiopic code points, private use, controls, defective combining sequences, full stops typed as two wordspaces), lossless normalization (NFC or NFD, never folding distinct syllables, with opt-in repair of ፡፡ to ። as W3C's Ethiopic Layout Requirements describe), Ethiopic numerals in both directions (CSS Counter Styles `ethiopic-numeric`, checked against CLDR's `%ethiopic` rules), Ethiopic-aware word and sentence segmentation, and grapheme-safe counting, slicing and truncation.
