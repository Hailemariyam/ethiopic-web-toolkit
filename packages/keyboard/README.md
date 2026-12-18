# @ethiopic/keyboard

Ethiopic keyboard input for the web: type Amharic on any keyboard that types Latin letters, live in text fields or by converting text. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Live typing that behaves like typing.** Converted keystrokes go through the browser's own editing command, so the caret, the selection, undo and `input` events work as usual, in `<input>`, `<textarea>` and contenteditable elements.
- **Leaves other input alone.** Input methods (IME composition), Ethiopic system keyboards, dictation, autocomplete, shortcuts and Backspace work as they do without it.
- **One engine, two modes.** The same layout converts keystrokes as they happen and converts text afterwards with `convertText`, with the same result.
- **Layouts are data.** A layout is a list of rules, "this text before the caret, this key, gives that". Custom layouts need no change to the engine.
- **Framework independent.** Layouts and conversion run in browsers, Node.js and workers; the browser part is a separate entry point, `@ethiopic/keyboard/dom`. Depends only on `@ethiopic/core`. ESM, tree-shakeable.

```sh
pnpm add @ethiopic/keyboard
```

The [keyboard guide](../../docs/keyboard.md) explains how typing works and how to write a layout. The [playground](../../apps/playground) lets you type with every layout and see the Unicode it produces.

> **Layout status.** The built-in Amharic mnemonic layout is **verified**: every fixture from its reference's documentation and source, and 2,500 random key sequences, type the same text in the reference implementation (`pnpm verify:keyman`). Power Geez and Visual Geez are not implemented: no authentic reference for them is available. See [standards/keyboard-layouts](../../standards/keyboard-layouts/README.md).

## Quick start

```ts
import { attachKeyboard } from "@ethiopic/keyboard/dom";

const keyboard = attachKeyboard(document.querySelector("textarea")!, {
  layout: "amharic-mnemonic",
});

// selam → ሰላም, Tiena ysTlN → ጤና ይስጥልኝ, ityoPya → ኢትዮጵያ
toggleButton.addEventListener("click", () => keyboard.toggle()); // Ethiopic ⇄ Latin
```

```ts
import { convertText } from "@ethiopic/keyboard";

convertText("selam:: adis abeba", { layout: "amharic-mnemonic" }); // "ሰላም። አዲስ አበባ"
```

Give the field `lang="am"`, and switch off the browser's helpers, which would change what the user types: with this layout `S` types another letter than `s`.

```html
<textarea lang="am" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
```

## Live typing

`attachKeyboard(element, options?)` converts typing in an `<input>` (type `text`, `search`, `url`, `tel` or `password`), a `<textarea>` or a contenteditable element, and returns a controller.

| Option         | Default                                                 | Meaning                                  |
| -------------- | ------------------------------------------------------- | ---------------------------------------- |
| `layout`       | the global `keyboard.layout` setting, which must be set | A layout id or a `KeyboardLayout` object |
| `registry`     | the shared registry, with the built-in layouts          | Where a layout id is looked up           |
| `enabled`      | the global `keyboard.enabled` setting (`true`)          | Whether conversion starts switched on    |
| `convertPaste` | `false`                                                 | Whether pasted text is converted too     |

The defaults come from `@ethiopic/core`'s configuration when the keyboard is attached: `configure({ keyboard: { layout: "amharic-mnemonic" } })` sets them for the whole application.

| Controller                                | Does                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `enabled`, `layout`, `convertPaste`       | The current settings                                                                                                     |
| `enable()`, `disable()`, `toggle(force?)` | Switch conversion on or off. `toggle` returns the new state                                                              |
| `setLayout(layout)`                       | Switch layouts, by id or object. Throws for an unknown id; nothing changes                                               |
| `setConvertPaste(convert)`                | Convert pasted text, or not                                                                                              |
| `on("change", listener)`                  | Called after any setting changes, with `{ enabled, layout, convertPaste }`. Returns a function that removes the listener |
| `reset()`                                 | Start the next keystroke afresh, as if the caret had moved                                                               |
| `destroy()`                               | Remove the keyboard from the element. The element can then get another one                                               |

What it does with each kind of input:

| Input                                                                                             | Result                                                                                                                |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| A keystroke that types one character                                                              | Given to the layout with the text before the caret. If a rule applies, the edit replaces the browser's insertion      |
| A selection, then a keystroke                                                                     | The selection is replaced, and the key composes with the text before it                                               |
| Backspace and other deletions                                                                     | Left to the browser. One Backspace deletes a whole syllable, since a syllable is one character                        |
| Undo, redo                                                                                        | Left to the browser. Each converted keystroke is one undo step                                                        |
| Paste                                                                                             | Kept as it is, unless `convertPaste` is on: then it is converted on its own, as `convertText` would, in one undo step |
| Input method composition                                                                          | Left alone, and the next keystroke starts afresh                                                                      |
| Text inserted in one piece (dictation, autocomplete, emoji pickers)                               | Left alone                                                                                                            |
| Characters the layout has no rule for (Ethiopic from a system keyboard, digits, most punctuation) | Typed as they are                                                                                                     |

A keystroke composes with the text already before the caret: put the caret after ስ and type `a`, and the ስ becomes ሳ. In a contenteditable element only the text node the caret is in counts, so composition doesn't reach across formatting. The adapter reads at most `KEYBOARD_CONTEXT_LENGTH` (32) characters before the caret, however long the text.

**Android.** Most Android keyboards compose whole words instead of sending keystrokes, so the layout can't convert their typing. Text they insert is left as it is, so nothing breaks; Android users are better served by an Ethiopic system keyboard.

## Converting text

```ts
import { convertText, getKeyboardLayouts, typeKeys } from "@ethiopic/keyboard";

convertText("Tiena ysTlN", { layout: "amharic-mnemonic" }); // "ጤና ይስጥልኝ"

// What typing "a" after existing text does, as an edit of the text before the caret:
const amharic = getKeyboardLayouts().getOrThrow("amharic-mnemonic");
typeKeys(amharic, "ሰላም ስ", "a"); // { handled: true, deleteBefore: 1, insert: "ሳ", state: {} }
```

`convertText(text, { layout, registry? })` types each character of `text` in turn, starting from an empty field, and returns the result. It is deterministic: the same text always gives the same result, the one live typing gives. Characters the layout doesn't handle, Ethiopic included, are kept.

`typeKeys(layout, before, keys, state?)` is the engine underneath. It returns the net edit that typing `keys` makes to the text `before` the caret: how many code points to delete from its end and what to insert.

## Layouts

| Id                 | Name               | Language | Status   |
| ------------------ | ------------------ | -------- | -------- |
| `amharic-mnemonic` | Amharic (mnemonic) | `am`     | Verified |

The Amharic mnemonic layout follows the Geʾez Frontier Foundation's [mnemonic keyboard specification](https://keyboards.ethiopic.org/specification/) and behaves like its Amharic keyboard for Keyman, version 3.3: a consonant key types the sixth order (`s` ስ), a vowel after it chooses the order (`se` ሰ, `su` ሱ, `si` ሲ, `sa` ሳ, `sie` ሴ, `so` ሶ), `'` keeps keys apart (`s'a` ስአ), `::` types ።, and `#1` types ፩. [Its specification](../../standards/keyboard-layouts/amharic-mnemonic.md) lists every key with its source and the differences from the reference. `AMHARIC_MNEMONIC_CHART` holds its key chart, for on-screen help.

`getKeyboardLayouts()` returns the shared registry from `@ethiopic/core` with the built-in layouts registered. Register custom layouts there to use them by id everywhere. `getBuiltInLayouts()` returns the built-in layouts alone.

## Custom layouts

`createRuleLayout` builds a layout from rules, and validates them:

```ts
import { convertText, createRuleLayout, getKeyboardLayouts } from "@ethiopic/keyboard";

const layout = createRuleLayout({
  id: "my-layout",
  name: "My layout",
  languages: ["am"],
  rules: [
    { key: "s", output: "ስ" },
    { before: "ስ", key: "a", output: "ሳ" },
    { before: "ስ", key: "'", output: "ስ", stop: true },
  ],
});

getKeyboardLayouts().register(layout);
convertText("sa s'a", { layout: "my-layout" }); // "ሳ ስa"
```

| Rule field | Meaning                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `key`      | The character the key types: exactly one character                                                  |
| `before`   | Text that must be right before the caret. Default: none, so the rule applies anywhere               |
| `output`   | Replaces `before`; the key itself is not typed. An empty output deletes `before`                    |
| `stop`     | Puts an invisible stop before the caret: no rule's `before` reaches across it until the caret moves |

When several rules match, the one with the longest `before` wins. A key without a matching rule types its own character. Each combination of `before` and `key` may appear once. A layout has 1 to 20,000 rules (`MAX_RULES`), each text at most 16 characters (`MAX_RULE_TEXT`), and no control characters. `validateRuleLayout(definition)` returns every problem without throwing.

Any object implementing `KeyboardLayout` from `@ethiopic/core` works as well, for layouts that rules can't express; see the [core README](../core/README.md#keyboard-layouts).

## Errors

| Error                               | When                                                                                                                                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ValidationError` (`INVALID_VALUE`) | An invalid layout definition, rule or option. `issues` lists every problem with its path, such as `rules[3].key`                                                                                                                             |
| `EthiopicError` (`UNKNOWN_ID`)      | A layout id that nobody registered                                                                                                                                                                                                           |
| `EthiopicError` (`INVALID_VALUE`)   | `attachKeyboard` with no layout given or configured, on an element that already has a keyboard, on an input type without text selection (`email`, `number`), or on a destroyed controller. Also a custom layout returning an impossible edit |

## Security

- Layouts are data: rules are validated (lengths, counts, no control characters or unpaired surrogates) and never executed.
- Text is inserted as text, with `insertText` or `setRangeText`; nothing is parsed as HTML.
- No network requests, no storage, no inline styles or scripts: it works under a strict Content Security Policy with Trusted Types, as the playground's tests check.

## Browser support

`@ethiopic/keyboard` needs Chrome and Edge 85, Firefox 79 or Safari 14, and live typing (`@ethiopic/keyboard/dom`) needs Firefox 87. The [browser support table](../../docs/browser-support.md) is worked out from the built code. The features live typing relies on, from [MDN's browser compatibility data](https://github.com/mdn/browser-compat-data):

| Feature                                                    | Chrome, Edge | Firefox | Safari |
| ---------------------------------------------------------- | ------------ | ------- | ------ |
| `beforeinput` (live typing)                                | 60           | 87      | 10.1   |
| Converted keystrokes in the undo history of input/textarea | 60           | 89      | 10.1   |

Firefox 87 and 88 type correctly but leave converted keystrokes out of the undo history: the adapter edits the field directly there and reports the change with an `input` event.

Tested in Chrome, Firefox and WebKit on Linux with Playwright ([keyboard.spec.ts](../../apps/playground/e2e/keyboard.spec.ts)); input method composition in Chrome only. WebKit puts a Backspace in the same undo step as the keystroke typed just before it, as it does for any typing, so one undo there takes back both.
