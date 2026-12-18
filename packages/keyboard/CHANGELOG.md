# @ethiopic/keyboard

## 0.1.0

### Minor Changes

- First release of `@ethiopic/keyboard`: a rule-based keyboard layout engine (longest match on the text before the caret, invisible stops), validated custom layouts, `convertText` for programmatic conversion, and live typing for inputs, textareas and contenteditable elements in `@ethiopic/keyboard/dom`. Live typing keeps the caret, the selection, the browser's undo history and `input` events, and leaves input method composition, dictation, deletion and (by default) paste to the browser. Ships the Amharic mnemonic layout, which follows the Geʾez Frontier Foundation's specification and its Keyman keyboard 3.3, verified against the reference implementation (KeymanWeb) by `pnpm verify:keyman`.
