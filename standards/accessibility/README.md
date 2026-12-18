# Accessibility

Rules every package and adapter follows (SRS §15.3). They are checked in code review and, from Phase 4, in browser tests.

## Language attributes

Screen readers pick a voice and pronunciation rules, and browsers pick fonts, hyphenation and spell checking, from the `lang` attribute. Wrong or missing `lang` makes Ethiopic text unreadable to assistive technology (WCAG 2.2 success criteria 3.1.1 and 3.1.2).

- Use the language definition's `tag`, not a guess: `getLanguageRegistry().get("am")?.tag` → `am`.
- When a language's default script isn't Ethiopic, the tag carries the script: Ethiopic-script Oromo is `om-Ethi`, because `om` alone means Latin-script Oromo.
- Mark the language of each part that differs from the page: an Amharic page quoting an English term wraps the term in `lang="en"`, and an English page showing an Amharic name wraps it in `lang="am"`.
- Never set `dir="rtl"` for Ethiopic. It is a left-to-right script.

## Keyboard input

- **Coexist with native input.** When an operating-system Ethiopic keyboard, an IME or voice input is active, the toolkit's keyboard engine stays out of the way. It doesn't intercept composition events or text that already arrives as Ethiopic.
- **Never trap keys.** Tab, Shift+Tab, Escape, arrow keys and shortcuts with Ctrl, Alt or Meta pass through unchanged.
- **A visible, keyboard-operable switch.** Applications decide the UI. The adapters expose enabling and disabling conversion, and the current layout, so the state can be shown and announced.
- **Keep native editing.** Undo, selection, caret movement and the browser's spell checking keep working in fields where conversion is on.

## Text handling

- Don't split a syllable from its combining marks (U+135D–U+135F) when deleting or truncating.
- Don't strip Ethiopic punctuation as "noise". ። and ፡ carry meaning.
- Count characters by code point when showing limits ("20 characters left").
