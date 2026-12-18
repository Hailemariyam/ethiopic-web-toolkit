# Ethiopic keyboard input on the web

A guide to letting people type Ethiopic in web pages, and to writing keyboard layouts. The API is documented in the [`@ethiopic/keyboard` README](../packages/keyboard/README.md). The [keyboard playground](../apps/playground) lets you type with every layout and shows the Unicode characters it produces.

Behaviour described here was tested in Chrome, Firefox and WebKit (Safari's engine) on Linux, through Playwright. Input method composition was tested in Chrome only: Playwright can drive an input method only through the Chrome DevTools Protocol.

## Do you need a web keyboard?

Most people who type Ethiopic every day have an Ethiopic keyboard installed in their operating system, and the toolkit never gets in its way: text from system keyboards and input methods passes through unchanged. A web keyboard helps everyone else: people on a shared or borrowed computer, people who type Ethiopic now and then, and forms that should accept Amharic without asking users to install anything.

So make it easy to switch off, and remember the choice: a user with a system keyboard doesn't need it, and one who switches to typing English needs to get Latin letters back in one step.

## Typing with the Amharic mnemonic layout

The built-in layout spells Amharic by sound on a QWERTY keyboard. The [specification](../standards/keyboard-layouts/amharic-mnemonic.md) lists every key; in short:

- **A consonant alone types the sixth order**, the vowel-less form: `s` ስ, `l` ል, `m` ም.
- **A vowel after it chooses the order**: `e` first (ሰ), `u` second (ሱ), `i` third (ሲ), `a` fourth (ሳ), `ie` fifth (ሴ), `o` seventh (ሶ). So `selam` is ሰላም and `ityoPya` is ኢትዮጵያ.
- **Capitals type other letters** where Amharic has more consonants than the Latin alphabet has letters: `t` ት but `T` ጥ, `c` ች but `C` ጭ, `n` ን but `N` ኝ. Where there is no second letter, both cases type the same one (`l` and `L` both type ል).
- **Doubling a key types the second letter of a sound**: `ss` ሥ, `hh` ኅ, `SS` ፅ.
- **`u` then a vowel types the labialized forms**: `lua` ሏ, `kua` ኳ, `kue` ኰ, `gue` ጐ.
- **A vowel on its own types the glottal stop series**: `a` አ, `u` ኡ, `i` ኢ. Repeating it walks to the ʿayn series: `aa` ዓ.
- **The apostrophe keeps keys apart**: `s'a` is ስአ, not ሳ, and `gebr'iel` is ገብርኤል.
- **Punctuation**: `:` ፡ (wordspace), `::` ። (full stop), `,` ፣, `;` ፤.
- **Numerals**: `#` and a digit, then zeros: `#1` ፩, `#20` ፳, `#100` ፻.

Typing continues text that is already there: put the caret after ስ, type `a`, and it becomes ሳ. Backspace deletes the whole syllable, because a syllable is one Unicode character.

## Adding Ethiopic typing to a page

```html
<label for="message">Message</label>
<textarea
  id="message"
  lang="am"
  autocapitalize="off"
  autocorrect="off"
  spellcheck="false"
></textarea>
<button type="button" id="ethiopic-typing" aria-pressed="true">Ethiopic typing</button>
```

```ts
import { attachKeyboard } from "@ethiopic/keyboard/dom";

const field = document.querySelector<HTMLTextAreaElement>("#message")!;
const button = document.querySelector<HTMLButtonElement>("#ethiopic-typing")!;
const keyboard = attachKeyboard(field, { layout: "amharic-mnemonic" });

button.addEventListener("click", () => keyboard.toggle());
keyboard.on("change", ({ enabled }) => button.setAttribute("aria-pressed", String(enabled)));
```

- **`lang="am"`** tells screen readers, spell checkers and fonts that the text is Amharic. It is also how [`@ethiopic/typography`](typography.md) styles it.
- **Switch off capitalization and correction.** With this layout `s` and `S` are different letters, so a phone that capitalizes the first letter changes the word. Autocorrect and spell checking would "fix" the Latin keys the user is typing.
- **Make the switch a real button** with `aria-pressed`, and keep its label fixed: the pressed state is what changes, and screen readers announce it. The playground also reports the change in a status line.
- **Keep the same setting for every field** on the page, as the playground does: switching for one field and not the next surprises people.
- **Don't take over shortcuts** the user may need, such as Ctrl+Space or Shift+Space, which switch input methods on some systems. If you add a shortcut for the switch, show it next to the button.
- **Offer a key chart.** `AMHARIC_MNEMONIC_CHART` holds the keys and letters; the playground draws its chart from it.

Contenteditable elements work the same way: `attachKeyboard(element, …)`. Composition stays within the text node the caret is in, so it doesn't reach across bold or italic formatting.

### Frameworks

The adapter edits through the browser's own editing command, which fires the same `input` events as typing. Frameworks that read text fields on `input` events see every change, as React's `onChange` and Vue's `v-model` do. Attach the keyboard when the element is mounted and call `destroy()` when it is unmounted. [`@ethiopic/react`](../packages/react/README.md), [`@ethiopic/vue`](../packages/vue/README.md) and [`@ethiopic/web-components`](../packages/web-components/README.md) do that for you; the [framework guide](frameworks.md) shows each one, with Next.js, Nuxt and Vite.

### Phones and tablets

Most Android keyboards compose whole words before inserting them, and send no single keystrokes. The adapter leaves that text alone, so nothing breaks, but it can't convert it. On Android an Ethiopic system keyboard is the better choice. iOS and iPadOS haven't been tested yet.

## How live typing works

The adapter listens to the `beforeinput` event, not to `keydown`. `beforeinput` says which text a keystroke is about to insert, whatever the operating system's keyboard layout, and isn't sent for shortcuts. For an insertion of one character, the adapter:

1. reads up to 32 characters before the selection (`KEYBOARD_CONTEXT_LENGTH`),
2. asks the layout what typing that character there does,
3. if the layout has a rule, cancels the browser's insertion and selects the text to replace,
4. replaces it with `document.execCommand("insertText")`, so the browser records the change for undo and fires `input` events. If the command does nothing, it edits the field directly with `setRangeText` and fires the `input` event itself.

Everything else goes to the browser: deletions, undo, paste (unless `convertPaste` is on), input method composition, and text inserted in one piece by dictation or autocomplete. That is how the adapter coexists with input methods and assistive technology (SRS §7.4): it never touches text it didn't get from a single keystroke.

`execCommand` is marked deprecated, but no replacement exists for editing that the browser records in its undo history, and every browser implements `insertText`.

## Converting text

`convertText` applies a layout to text that was typed elsewhere, for example in a form submitted without JavaScript, or in data typed by people who had no Ethiopic keyboard:

```ts
import { convertText } from "@ethiopic/keyboard";

convertText("selam:: Tiena ysTlN", { layout: "amharic-mnemonic" }); // "ሰላም። ጤና ይስጥልኝ"
```

It gives exactly what live typing gives. Ethiopic text already in the input is kept. Convert only text you know was typed with the layout, and only once: English words are converted too (`hello` becomes ሀልሎ), and converting a result again can change it (an apostrophe that was kept, as in መል'አክ, is consumed the second time).

## Custom layouts

A rule says: with this text before the caret, this key types that. `createRuleLayout` builds a layout from rules:

```ts
import { createRuleLayout, getKeyboardLayouts } from "@ethiopic/keyboard";

const layout = createRuleLayout({
  id: "my-layout",
  name: "My layout",
  languages: ["am"],
  rules: [
    { key: "s", output: "ስ" }, // s anywhere types ስ
    { before: "ስ", key: "a", output: "ሳ" }, // a after ስ replaces it with ሳ
    { before: "ስ", key: "'", output: "ስ", stop: true }, // ' after ስ keeps it apart
  ],
});
getKeyboardLayouts().register(layout); // now usable by id everywhere
```

How rules apply:

- The rule whose `before` matches the end of the text before the caret applies; when several do, the longest `before` wins.
- `output` replaces `before`, and the key's own character is not typed. To keep `before`, repeat it at the start of `output`.
- A key with no matching rule types its own character.
- `stop: true` leaves an invisible stop before the caret. No rule's `before` reaches across it, so the next key starts afresh. The stop is forgotten when the caret moves.
- Rules match the character a key types (`KeyboardEvent.key`), not the key's position, so a layout works with any keyboard that types those characters.

Generate rules rather than writing them all out. In the Ethiopic block each consonant family is seven consecutive code points, in the order of the vowels, so the orders of a family are its first code point plus 0 to 6. The built-in layout ([amharic-mnemonic.ts](../packages/keyboard/src/layouts/amharic-mnemonic.ts)) builds its 1,039 rules from a few tables that way.

Test a layout with fixtures, pairs of typed keys and expected text, through `convertText`. Include repeated keys, sequences across words, the apostrophe and text that was already there (`typeKeys(layout, "ስ", "a")`). A layout that claims to be compatible with an existing product must follow the [verification protocol](../standards/keyboard-layouts/README.md) before it is marked verified.

For behaviour rules can't express, implement `KeyboardLayout` from `@ethiopic/core` directly; see the [core README](../packages/core/README.md#keyboard-layouts).
