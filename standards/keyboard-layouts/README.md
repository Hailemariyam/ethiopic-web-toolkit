# Keyboard layout verification

SRS §7.1 says Power Geez and Visual Geez mappings must be "researched and verified against authentic reference implementations and documented keyboard behavior", that the toolkit "must not assume that two layouts use identical key mappings", and that it must respect third-party intellectual property. This page turns those requirements into a protocol. Phase 4 follows it, and so does any contributed layout that claims compatibility with an existing product.

## Layouts

| Layout                                                       | Status              | Notes                                                                                                                                                                                                              |
| ------------------------------------------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Amharic mnemonic](amharic-mnemonic.md) (`amharic-mnemonic`) | Ships, **verified** | Follows the Geʾez Frontier Foundation's open specification and its Keyman keyboard 3.3. `pnpm verify:keyman` types 3,617 sequences into the reference implementation (KeymanWeb) and finds no difference           |
| [Power Geez](power-geez.md)                                  | Not implemented     | No authentic reference available; third-party descriptions conflict                                                                                                                                                |
| [Visual Geez](visual-geez.md)                                | Not implemented     | No authentic reference available                                                                                                                                                                                   |
| Standard Ethiopic                                            | Not implemented     | The national standard, ES 3449:2008 _Ethiopic Keyboard Layout_ (Quality and Standards Authority of Ethiopia, now the Ethiopian Standards Agency), is not publicly available. A layout needs a copy of the standard |
| Custom layouts                                               | Supported           | `createRuleLayout` builds one from rules; any object implementing `KeyboardLayout` works too. See the [keyboard guide](../../docs/keyboard.md#custom-layouts)                                                      |

## What "verified" means

A layout may set `verification.status: "verified"` only when all of the following hold:

1. **A written mapping specification** exists in this folder (`<layout-id>.md`). It covers every key sequence the layout handles, including multi-key sequences, vowel orders, labialized forms, punctuation, numerals, and what happens with an invalid sequence.
2. **Every row of the specification has a source**: the product's own published documentation, or observation of the reference implementation (product name, version, operating system, date).
3. **Reference fixtures** (`typed keys → expected Unicode text`) cover every row, plus composition edge cases: repeated keys, backspace in the middle of a syllable, switching layouts mid-word.
4. **The fixtures are reproduced on the reference implementation**, in one of two ways:
   - a second contributor types a sample of them, at least 10% and every ambiguous case, on the reference implementation and records the results; or
   - an automated comparison in this repository types every fixture into the reference implementation, and compares the text with the layout's. It must pin the reference's files by SHA-256, block every network request while it runs, and be runnable by anyone. `pnpm verify:keyman` is one ([apps/playground/reference](../../apps/playground/reference/keyman.spec.ts)).
5. The layout's `verification.references` lists the sources and the specification file.

Until then the layout ships, if at all, as `status: "unverified"`, and the documentation labels it experimental.

## Intellectual property

- Record **behaviour** (this key sequence produces this Unicode text) in our own words and fixtures. Never copy the product's software, data files, fonts, help text or documentation into the repository.
- Product names are used only to describe compatibility ("compatible with Power Geez typing"), never as the toolkit's own product name, and never to imply endorsement.
- If a vendor's licence forbids reverse engineering or describing its behaviour, stop and open a discussion before going further.

## Things to establish per layout

These questions must be answered with evidence, not assumed. Different products answer them differently:

- How vowel orders are typed: which key or key sequence gives each of the seven orders and the labialized form.
- How doubled vowels behave (for example, whether a repeated vowel key changes the order).
- How shifted letters map, for consonants whose lowercase and uppercase keys give different rows.
- Punctuation and numeral entry (፡ ። ፣ ፤ and ፩–፼).
- What Backspace does inside a composed syllable: remove the whole syllable or step back one key.
- What happens when the caret moves or the selection changes mid-composition.
- Whether the layout depends on the physical key position (`KeyboardEvent.code`) or on the produced character (`KeyboardEvent.key`). This matters for users with non-US keyboards.

## Layout contract

Layouts implement `KeyboardLayout` from `@ethiopic/core`: a pure `process(input, context)`, where `context` holds the text before the caret (up to `KEYBOARD_CONTEXT_LENGTH`, 32 code points) and the layout's own state. It returns either "not handled" (the key types its own character) or an edit: delete so many code points before the caret, insert this text. Fixtures run against it directly, without a browser. See [docs/architecture.md](../../docs/architecture.md#keyboard-layouts-are-pure-functions).
