# Amharic mnemonic layout (`amharic-mnemonic`)

|          |                                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package  | `@ethiopic/keyboard`, [src/layouts/amharic-mnemonic.ts](../../packages/keyboard/src/layouts/amharic-mnemonic.ts)                                    |
| Language | Amharic (`am`)                                                                                                                                      |
| Status   | **Verified** (2026-12-18): all five steps of the [verification protocol](README.md#what-verified-means) are done; see [Verification](#verification) |
| Size     | 1,039 rules, 111 of them stops; no rule reads more than 3 characters before the caret                                                               |

This layout types Amharic on a keyboard that types Latin letters, by sound: `selam` gives ሰላም. It follows the Geʾez Frontier Foundation's mnemonic keyboard specification and aims to behave exactly like that foundation's Amharic keyboard for Keyman, version 3.3, as KeymanWeb runs it.

## Sources

| #   | Source                                                                                                                                                                                                                                                                                                                                                                   | What it gives                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Geʾez Frontier Foundation, _Principles and Specification for Mnemonic Ethiopic Keyboards_, <https://keyboards.ethiopic.org/specification/>, Appendix B (Amharic, dated 2009-01-17). Retrieved 2026-12-17.                                                                                                                                                                | The principles: consonant alone is the sixth order, vowels select the other orders, the apostrophe separates, doubled keys for the second ሰ, ሀ and ጸ |
| S2  | Keyman keyboard `gff_amharic` 3.3 (26 July 2025), source `gff_amharic.kmn` in [keymanapp/keyboards](https://github.com/keymanapp/keyboards/tree/master/release/gff/gff_amharic), commit `bdddb28f11b47f20d549e1e616148a162f8d686b` (25 July 2025), SHA-256 `a6a9c03ec207ca4f3d136935ad1a3fc4e5c62bbdfdbdab57595b4615ebe64fb4`. MIT licence, © Geʾez Frontier Foundation. | Every rule, as the reference applies it                                                                                                              |
| S3  | The keyboard's help page, <https://help.keyman.com/keyboard/gff_amharic/current-version> (version 3.3). Retrieved 2026-12-17.                                                                                                                                                                                                                                            | Typing tables and worked examples                                                                                                                    |
| S4  | KeymanWeb 18.0.255 (`keymanweb.js`, SHA-256 `ea7c460fc90c6dd75401738c3665664723daaad46fc6567dfcf6974a2ed73ea8`) and the compiled keyboard `gff_amharic-3.3.js` (SHA-256 `c3d8425b879bac6d580a84e2defef3e4019b692790a646ad39f2dee89dc10b72`), from s.keyman.com                                                                                                           | The reference implementation for the web, which `pnpm verify:keyman` types into                                                                      |

The rules are not copied from S2. They are generated from the structure of the Ethiopic block (each consonant family is seven consecutive code points) plus the tables below, written in our own words. S2 is MIT-licensed, so even a copy would be allowed, but generating keeps the layout readable and the rules checkable.

## How it works

The layout reads the text **before the caret** and the key typed, and replaces the end of that text, as Keyman does:

- `s` types ስ. Then `a` replaces ስ with ሳ, because the rule "ስ before the caret, key `a`" exists. This works after text that was already in the field, not only right after typing.
- The rule with the longest match before the caret wins; rules never overlap otherwise.
- A key that no rule handles types its own character. Ethiopic characters, digits and most punctuation pass through unchanged.
- **Stops.** The apostrophe after a letter or vowel types nothing and puts an invisible stop before the caret: no rule may reach across it. `s'a` gives ስአ, not ሳ. The stop is forgotten when the caret moves, as Keyman forgets its deadkeys.
- Rules match the **character a key types**, not the key's position, so the layout works on any keyboard that types Latin letters: on AZERTY, the key labelled A types `a`.
- **Caps Lock.** The reference switches Caps Lock off while it is active (`&CapsAlwaysOff`). A web page can't, so with Caps Lock on, letters type their capital rows (`s` becomes `S`, ጽ instead of ስ). Fields should also set `autocapitalize="off"` so phones don't capitalize the first letter.

## Consonants

A consonant key alone types the sixth order. A vowel key after it selects the order: `e` first, `u` second, `i` third, `a` fourth, `ie` fifth (the third order followed by `e`), `o` seventh. The vowel keys work in either case (`E` as `e`). Generated from `AMHARIC_MNEMONIC_CHART`:

| Keys       | +e  | +u  | +i  | +a  | +ie | alone | +o  | With w                                  |
| ---------- | --- | --- | --- | --- | --- | ----- | --- | --------------------------------------- |
| `h`        | ሀ   | ሁ   | ሂ   | ሃ   | ሄ   | ህ     | ሆ   | `ue` ኈ, `uu` ኍ, `ui` ኊ, `ua` ኋ, `uie` ኌ |
| `l` or `L` | ለ   | ሉ   | ሊ   | ላ   | ሌ   | ል     | ሎ   | `ua` ሏ                                  |
| `H`        | ሐ   | ሑ   | ሒ   | ሓ   | ሔ   | ሕ     | ሖ   | `ua` ሗ                                  |
| `m` or `M` | መ   | ሙ   | ሚ   | ማ   | ሜ   | ም     | ሞ   | `ua` ሟ                                  |
| `ss`       | ሠ   | ሡ   | ሢ   | ሣ   | ሤ   | ሥ     | ሦ   | `ua` ሧ                                  |
| `r` or `R` | ረ   | ሩ   | ሪ   | ራ   | ሬ   | ር     | ሮ   | `ua` ሯ                                  |
| `s`        | ሰ   | ሱ   | ሲ   | ሳ   | ሴ   | ስ     | ሶ   | `ua` ሷ                                  |
| `x` or `X` | ሸ   | ሹ   | ሺ   | ሻ   | ሼ   | ሽ     | ሾ   | `ua` ሿ                                  |
| `q` or `Q` | ቀ   | ቁ   | ቂ   | ቃ   | ቄ   | ቅ     | ቆ   | `ue` ቈ, `uu` ቍ, `ui` ቊ, `ua` ቋ, `uie` ቌ |
| `b` or `B` | በ   | ቡ   | ቢ   | ባ   | ቤ   | ብ     | ቦ   | `ua` ቧ                                  |
| `v` or `V` | ቨ   | ቩ   | ቪ   | ቫ   | ቬ   | ቭ     | ቮ   | `ua` ቯ                                  |
| `t`        | ተ   | ቱ   | ቲ   | ታ   | ቴ   | ት     | ቶ   | `ua` ቷ                                  |
| `c`        | ቸ   | ቹ   | ቺ   | ቻ   | ቼ   | ች     | ቾ   | `ua` ቿ                                  |
| `hh`       | ኀ   | ኁ   | ኂ   | ኃ   | ኄ   | ኅ     | ኆ   | `ue` ኈ, `uu` ኍ, `ui` ኊ, `ua` ኋ, `uie` ኌ |
| `n`        | ነ   | ኑ   | ኒ   | ና   | ኔ   | ን     | ኖ   | `ua` ኗ                                  |
| `N`        | ኘ   | ኙ   | ኚ   | ኛ   | ኜ   | ኝ     | ኞ   | `ua` ኟ                                  |
| `k`        | ከ   | ኩ   | ኪ   | ካ   | ኬ   | ክ     | ኮ   | `ue` ኰ, `uu` ኵ, `ui` ኲ, `ua` ኳ, `uie` ኴ |
| `K`        | ኸ   | ኹ   | ኺ   | ኻ   | ኼ   | ኽ     | ኾ   | `ue` ዀ, `uu` ዅ, `ui` ዂ, `ua` ዃ, `uie` ዄ |
| `w` or `W` | ወ   | ዉ   | ዊ   | ዋ   | ዌ   | ው     | ዎ   | –                                       |
| `z`        | ዘ   | ዙ   | ዚ   | ዛ   | ዜ   | ዝ     | ዞ   | `ua` ዟ                                  |
| `Z`        | ዠ   | ዡ   | ዢ   | ዣ   | ዤ   | ዥ     | ዦ   | `ua` ዧ                                  |
| `y` or `Y` | የ   | ዩ   | ዪ   | ያ   | ዬ   | ይ     | ዮ   | –                                       |
| `d` or `D` | ደ   | ዱ   | ዲ   | ዳ   | ዴ   | ድ     | ዶ   | `ua` ዷ                                  |
| `j` or `J` | ጀ   | ጁ   | ጂ   | ጃ   | ጄ   | ጅ     | ጆ   | `ua` ጇ                                  |
| `g` or `G` | ገ   | ጉ   | ጊ   | ጋ   | ጌ   | ግ     | ጎ   | `ue` ጐ, `uu` ጕ, `ui` ጒ, `ua` ጓ, `uie` ጔ |
| `T`        | ጠ   | ጡ   | ጢ   | ጣ   | ጤ   | ጥ     | ጦ   | `ua` ጧ                                  |
| `C`        | ጨ   | ጩ   | ጪ   | ጫ   | ጬ   | ጭ     | ጮ   | `ua` ጯ                                  |
| `P`        | ጰ   | ጱ   | ጲ   | ጳ   | ጴ   | ጵ     | ጶ   | `ua` ጷ                                  |
| `S`        | ጸ   | ጹ   | ጺ   | ጻ   | ጼ   | ጽ     | ጾ   | `ua` ጿ                                  |
| `SS`       | ፀ   | ፁ   | ፂ   | ፃ   | ፄ   | ፅ     | ፆ   | `ua` ጿ                                  |
| `f` or `F` | ፈ   | ፉ   | ፊ   | ፋ   | ፌ   | ፍ     | ፎ   | `ua` ፏ                                  |
| `p`        | ፐ   | ፑ   | ፒ   | ፓ   | ፔ   | ፕ     | ፖ   | `ua` ፗ                                  |

Notes on the table, each from S2:

- Doubled keys select the second family of a sound: `ss` gives ሥ, `hh` ኅ, `SS` ፅ (rows `ss`, `hh`, `SS`).
- **"With w"**: `u` then a vowel gives the labialized forms. Most consonants have only the fourth (`lua` ሏ). ቀ, ኀ, ከ and ገ (and ሀ, which borrows ኀ's) have five: `ue`, `uu`, `ui`, `ua`, `uie`.
- The labialized fourth has its own letter for ሀ (ኋ), ቀ (ቋ), ኀ (ኋ), ከ (ኳ), ገ (ጓ) and ፀ (ጿ); for the others it is the letter after the seventh order.
- `o` after ኮ or ጎ switches to ኰ or ጐ, and back: a second spelling of the labialized first order that many typists expect.
- ቐ, ጘ and their labiovelars (ቑ, ጙ…) have no keys on a physical keyboard. The rules that compose them apply all the same, so text typed in another way (pasted, or from a touch layout) composes: ጙ then `a` gives ጟ.

## Vowels on their own

| Keys   | Text | Keys | Text | Keys  | Text |
| ------ | ---- | ---- | ---- | ----- | ---- |
| `a`    | አ    | `aa` | ዓ    | `aaa` | ዐ    |
| `aaaa` | ኣ    | `ae` | ኧ    | `e`   | እ    |
| `ee`   | ዕ    | `u`  | ኡ    | `uu`  | ዑ    |
| `i`    | ኢ    | `ii` | ዒ    | `ie`  | ኤ    |
| `iie`  | ዔ    | `o`  | ኦ    | `oo`  | ዖ    |

A vowel key with nothing to change types the glottal-stop letter (አ series). Repeating it walks the chain shown, which is how the ዐ series (ʿayn) is typed. `a` cycles: አ, ዓ, ዐ, ኣ, then a new አ. An apostrophe after a lone vowel stops the chain: `a'a` gives አአ.

## Punctuation

| Keys           | Text                                     | Keys           | Text                                                                  |
| -------------- | ---------------------------------------- | -------------- | --------------------------------------------------------------------- |
| `:`            | ፡ (wordspace)                            | `::`           | ። (full stop)                                                         |
| `:::`          | `:`                                      | `::::`         | ፡ (the cycle starts again)                                            |
| `,`            | ፣                                        | `,,`           | ፥                                                                     |
| `,,,`          | `,`                                      | `;`            | ፤                                                                     |
| `;;`           | `;`                                      | `:-`           | ፦                                                                     |
| `:+`           | ፠                                        | `:#`           | ፨                                                                     |
| `<` `<<` `<<<` | ‹ « <                                    | `>` `>>` `>>>` | › » >                                                                 |
| `_`            | ፟ (U+135F, the combining gemination mark) | `:'`           | ፡: the apostrophe is swallowed but sets no stop (`:':` still gives ።) |

**Numbers with punctuation.** People type ፡ in times and ፣ in thousands by mistake, so when a digit 1–9 follows "digit, ፡ or ፣", the punctuation becomes `:` or `,`: `1:30` stays `1:30` and `1,500` stays `1,500`. The rule needs the second digit to be 1–9, so `10:05` gives `10፡05` and `1,000` gives `1፣000`: this is what S2 does, and the layout keeps it.

## Numerals

`#` and a digit 1–9 type an Ethiopic numeral: `#1` ፩ … `#9` ፱. A `0` after it multiplies by ten in Ethiopic notation: `#10` ፲, `#20` ፳ … `#90` ፺, `#100` ፻, `#1000` ፲፻, `#10000` ፼, up to `#100000000` ፼፼. Further zeros are ignored. Other digits after a numeral stay Arabic digits (`#12` gives ፩2); see the differences below.

## Differences from the reference

| Behaviour                                                                                                                | Reference                                               | This layout                                                  | Why                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Accented vowel keys (ä, é, è, ê, ë, ù, ì, ò, ø…), æ for the fifth order, European letters (Ç→ጭ, ß→ጽ, Ñ→ኝ…), ¨ for U+135F | Keyman on Windows, macOS and Linux only (`$keymanonly`) | Not implemented                                              | KeymanWeb ignores these rules, and the toolkit follows the web reference              |
| Ctrl+Space as a stop, Shift+Space for ፡                                                                                  | Desktop Keyman only                                     | Not implemented                                              | Same; a web page also shouldn't take over these shortcuts                             |
| A digit after an Ethiopic numeral (`#12`)                                                                                | Desktop: ፩፪. KeymanWeb: ፩2                              | ፩2                                                           | Follows KeymanWeb                                                                     |
| Touch-layout keys (the vowel layer, the ፲፻ key)                                                                          | KeymanWeb on touch screens                              | Not implemented                                              | They need an on-screen keyboard; the rules that apply to their output are implemented |
| Caps Lock                                                                                                                | Switched off by Keyman                                  | Left as the system has it                                    | A web page can't change it                                                            |
| Backspace                                                                                                                | Deletes one character, a whole syllable                 | The same: Backspace is left to the browser                   |                                                                                       |
| Stops after the caret moves                                                                                              | Forgotten                                               | Forgotten when the caret moves or the text before it changes |                                                                                       |

### Where the help page and the source disagree

| Keys   | Help page (S3)     | Source rules (S2)                    | This layout   |
| ------ | ------------------ | ------------------------------------ | ------------- |
| `##1`  | "becomes #1"       | `#` is kept, then `#1` gives ፩: `#፩` | `#፩` (source) |
| `hua`  | blank in the table | ኋ (ሁ borrows ኀ's labiovelars)        | ኋ (source)    |
| `SSua` | blank in the table | ጿ                                    | ጿ (source)    |

The source is what the keyboard runs, so it wins. These cases are listed in `SOURCE_RULES` and are among the first to check on the reference implementation.

## Fixtures

In [src/test-support/amharic-mnemonic-fixtures.ts](../../packages/keyboard/src/test-support/amharic-mnemonic-fixtures.ts), run by [amharic-mnemonic.test.ts](../../packages/keyboard/src/layouts/amharic-mnemonic.test.ts):

- `HELP_EXAMPLES`: the help page's 14 worked examples, such as `Tiena ysTlN` ጤና ይስጥልኝ and `gebr'iel` ገብርኤል.
- `HELP_TABLE`: every cell of the help page's 32-row consonant table, typed with lowercase and uppercase vowels (more than 650 sequences).
- `HELP_VOWELS`, `HELP_PUNCTUATION`, `HELP_NUMERALS`: the help page's other tables.
- `SOURCE_RULES`: 43 behaviours the help page doesn't show, each with the S2 rule it comes from.
- Composition cases from the protocol: repeated keys (`sssss` ሥሥስ), consecutive words (`adis abeba` አዲስ አበባ), stops, text already before the caret, empty input, keys the layout doesn't handle.

Live typing (caret in the middle of text, selections, Backspace, undo, paste, input method composition, contenteditable) is tested in Chrome, Firefox and WebKit by [apps/playground/e2e/keyboard.spec.ts](../../apps/playground/e2e/keyboard.spec.ts).

## Verification

`pnpm verify:keyman` ([apps/playground/reference/keyman.spec.ts](../../apps/playground/reference/keyman.spec.ts)) downloads S4, checks both SHA-256 hashes, and loads them in headless Chrome with every network request blocked. It types each sequence below with real key events (Shift held for capitals) into KeymanWeb with the Amharic keyboard active, and compares the text with what this layout types:

- every fixture listed above: the help page's examples and tables, typed with lowercase and uppercase vowels, and the 43 source rules;
- 2,500 random sequences of one to eight keys, from a fixed seed, weighted towards vowels and repeated keys.

Result on 2026-12-18: **3,617 sequences, no difference.** That includes the cases where the help page and the source disagree: the reference types `#፩` for `##1`, ኋ for `hua` and ጿ for `SSua`, as this layout does.

What it doesn't cover: the desktop-only rules listed under [Differences from the reference](#differences-from-the-reference) (KeymanWeb doesn't run them either), touch layouts, and stops after the caret moves, which the adapter's tests cover instead. Rerun it after any change to the layout's rules; the report is written to `apps/playground/.cache/keyman/report.json`.
