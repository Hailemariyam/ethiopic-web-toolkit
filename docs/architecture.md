# Architecture

This document records how the toolkit is put together and why. It follows the SRS (v1.0, §6) and notes where the implementation makes a decision the SRS leaves open.

## The one rule

**The core works without a framework.** Keyboard conversion, Unicode processing, font metadata and typography configuration run in any JavaScript environment. React, Vue and Web Components get thin adapters around the core.

The rule is enforced, not just stated:

| Check                                                                                               | Where                             |
| --------------------------------------------------------------------------------------------------- | --------------------------------- |
| DOM-free packages compile against the ECMAScript library only, so a DOM API fails the typecheck     | `tooling/typescript/library.json` |
| Framework-independent packages may not depend on React, Vue, Svelte, Lit, Angular and similar       | `scripts/verify-packages.mjs`     |
| `core`, `keyboard`, `text-utils` and `web-components` may not take third-party runtime dependencies | `scripts/verify-packages.mjs`     |
| The React and Vue adapters take their framework as a peer dependency only                           | `scripts/verify-packages.mjs`     |
| Adapters render on the server without a DOM                                                         | `ssr.test.ts` in each adapter     |

## Package graph

```text
                    @ethiopic/core
        (Unicode data, languages, layout registry,
          configuration, events, errors, types)
          │            │             │            │
   @ethiopic/fonts  @ethiopic/   @ethiopic/   @ethiopic/
          │        text-utils    keyboard     typography ◄── fonts
          │            │             │            │
          └────────────┴──────┬──────┴────────────┘
                              │
         @ethiopic/react · @ethiopic/vue · @ethiopic/web-components
                              │
                 playground app · documentation site
```

Dependencies point down only. No core package depends on an adapter, and adapters don't depend on each other.

| Package                            | Environment                                                                                  | Runtime dependencies                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `@ethiopic/core`                   | Any JavaScript (no DOM)                                                                      | None                                                                   |
| `@ethiopic/text-utils`             | Any JavaScript (no DOM)                                                                      | `core` only                                                            |
| `@ethiopic/keyboard`               | Layout processing: any JavaScript. Event integration: browser, in a separate entry point     | `core` only                                                            |
| `@ethiopic/fonts`                  | Catalog: any JavaScript. Loader: browser, in a separate entry point                          | `core`                                                                 |
| `@ethiopic/typography`             | Any JavaScript (generates CSS text). Adding it to a page: browser, in a separate entry point | `core`, `fonts`                                                        |
| `@ethiopic/react`, `@ethiopic/vue` | Browser and SSR                                                                              | `core`, `keyboard`, `typography`; their framework as a peer dependency |
| `@ethiopic/web-components`         | Browser; importable during SSR                                                               | `core`, `keyboard`                                                     |

Browser-only code is kept in separate entry points (`@ethiopic/keyboard/dom`, `@ethiopic/fonts/dom`, `@ethiopic/typography/dom`), so the pure part can be imported on a server or in a worker. The adapters use only those entry points' public APIs, so anything an adapter does, an application without a framework can do too.

## What `@ethiopic/core` holds

| Module            | Contents                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unicode           | The five Ethiopic blocks, the 523 assigned Ethiopic code points as ranges, code point helpers. Shared by fonts (coverage), keyboard (output checks) and text-utils (detection, which adds names, categories and the rest of the character data). |
| Languages         | `LanguageDefinition`, built-in languages, language registry.                                                                                                                                                                                     |
| Keyboard contract | `KeyboardLayout`, `KeyboardInput`, `KeyboardContext`, `KeyboardState`, `KeyboardResult`, layout validation and registry. The engine itself is in `@ethiopic/keyboard`.                                                                           |
| Configuration     | `createConfigStore` (layered, validated, observable) and the core settings (language, keyboard defaults).                                                                                                                                        |
| Events            | `createEmitter`, the typed emitter every package uses.                                                                                                                                                                                           |
| Errors            | `EthiopicError` with stable codes, and `ValidationError` with issue lists.                                                                                                                                                                       |

### Keyboard layouts are pure functions

A layout maps a keystroke and its context (the text before the caret, up to 32 code points, and the layout's own state) to either "not handled", so the key types its own character, or an edit: delete so many code points before the caret, insert this text. It never touches the DOM. That gives the SRS's two modes from one implementation:

- **Live input** (§7.5 mode A): `attachKeyboard` in `@ethiopic/keyboard/dom` listens to `beforeinput`, reads the text before the caret, asks the layout, and applies the edit with the browser's own editing command, so the caret, the selection, undo and `input` events behave as for ordinary typing.
- **Programmatic conversion** (§7.5 mode B): `convertText` feeds characters to the same layout and applies edits to a string.

Because the layout reads the text itself rather than a buffer of earlier keys, typing after text that was already in the field composes with it, as it does in Keyman, and a layout needs no knowledge of the caret. Its state carries only what the text can't show, such as the apostrophe's invisible stop; the live adapter drops that state whenever the caret moves.

Live input uses `beforeinput` rather than `keydown`: it says what text a keystroke inserts whatever the operating system's keyboard layout, and it is not sent for shortcuts. Insertions that aren't one keystroke (input method composition, dictation, autocomplete, paste) are left to the browser, which is how the adapter coexists with them (§7.4).

Because layouts are deterministic, reference fixtures (typed keys → expected Unicode) test them without a browser. Browser tests then cover only event handling: the caret, selections, undo, paste, composition and contenteditable.

`deleteBefore` counts code points, so astral characters (Ethiopic Extended-B) can't be split in half.

### Configuration layers

SRS §14.1 asks for global, package-level, per-instance and runtime configuration. Each package has one store (`getGlobalConfig()` for core settings, its own store for package settings). Per-instance settings are options: `attachKeyboard(element, { layout, enabled })`, `useEthiopicKeyboard({ layout })` and the attributes of `<ethiopic-keyboard>` override the global defaults for one field. A part of an application that needs settings of its own can `derive()` a child store, which follows its parent's runtime changes until it overrides a setting itself, and pass it to `useEthiopicLanguage({ config })`. Every change is validated and misspelled keys are reported. Resolved values are deeply frozen, so a component can't mutate shared settings by accident.

### Shared registries

`getLayoutRegistry()`, `getLanguageRegistry()` and `getGlobalConfig()` are lazily created module-level singletons. An application registers a custom layout once, and every adapter can find it by id. If a bundle ends up with two copies of `@ethiopic/core` (two incompatible versions installed), each copy has its own registries. Package managers deduplicate compatible versions. The packages are released together, and changesets keeps their ranges of each other in step, so an application normally gets one copy.

## Data provenance

Data is checked against its authoritative source in the test suite, not copied from memory:

| Data                                                               | Source                                                                                                                          | Check                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ethiopic code point ranges                                         | Unicode 17.0 (UCD)                                                                                                              | `blocks.test.ts` sweeps every code point through `\p{Script=Ethiopic}` and compares                                                                                                                                                                                                                            |
| Block assigned counts                                              | Unicode 17.0                                                                                                                    | Compared with `\p{General_Category=Unassigned}`                                                                                                                                                                                                                                                                |
| Language names, default scripts                                    | CLDR 48                                                                                                                         | Compared with `Intl.DisplayNames` and `Intl.Locale#maximize`                                                                                                                                                                                                                                                   |
| Language `lang` tags                                               | BCP 47 + CLDR likely subtags                                                                                                    | Each tag must maximize to script `Ethi`                                                                                                                                                                                                                                                                        |
| Font weights, axes, versions, coverage                             | Font files from google/fonts at pinned commits, SHA-256-checked                                                                 | `measure:check` re-measures them in CI. Tests compare names, copyright notices and release versions                                                                                                                                                                                                            |
| Font language support                                              | Exemplar characters from Google's gflanguages (built on CLDR)                                                                   | Generated with the measurements                                                                                                                                                                                                                                                                                |
| Font licences                                                      | Each font's `OFL.txt` at the pinned commit; vendors' font lists for system fonts                                                | Copyright notices compared with the notice inside each font file                                                                                                                                                                                                                                               |
| Typography preset values                                           | SRS example values, W3C ELReq, WCAG 2.2, letter heights measured in the catalog's font files                                    | Each preset's `rationale` cites them. `presets.test.ts` checks the WCAG limits and the Ethiopic–Latin line-height gap                                                                                                                                                                                          |
| Browser behaviour with Ethiopic text                               | Chrome, Firefox and WebKit, through Playwright                                                                                  | `typography.spec.ts` fails when a browser changes: wordspace spacing, justification, line breaking                                                                                                                                                                                                             |
| Typography sample texts                                            | UDHR in XML project plain-text files                                                                                            | `sample.test.ts` compares them with the `@ethiopic/fonts` samples taken from the same files                                                                                                                                                                                                                    |
| Amharic mnemonic keyboard layout                                   | The Geʾez Frontier Foundation's keyboard specification and its Keyman keyboard 3.3 (source at a pinned commit, SHA-256-checked) | `amharic-mnemonic.test.ts` types the help page's examples and every cell of its tables, and 43 behaviours read from the source. `pnpm verify:keyman` types them all, and 2,500 random sequences, into the reference implementation. See [the specification](../standards/keyboard-layouts/amharic-mnemonic.md) |
| Browser behaviour with keyboard input                              | Chrome, Firefox and WebKit, through Playwright                                                                                  | `keyboard.spec.ts`: caret, selection, undo, paste, input method composition, contenteditable                                                                                                                                                                                                                   |
| Ethiopic character names, categories, numeral values, chart groups | UnicodeData.txt and NamesList.txt 17.0, SHA-256-pinned                                                                          | `unicode:check` regenerates and compares; tests compare categories with `\p{gc=…}`, ranges with `@ethiopic/core`, and the vowel orders of all 323 matrix syllables with their names                                                                                                                            |
| Ethiopic numerals                                                  | CSS Counter Styles Level 3 §7.2; CLDR 48 `%ethiopic` rules (copied verbatim, SHA-256 of `root.xml` recorded)                    | `numerals.test.ts` compares with a CLDR rule evaluator for 1–100,000 and 20,000 samples below 10¹⁸                                                                                                                                                                                                             |
| Ethiopic punctuation and segmentation rules                        | The Unicode Standard §19.1, W3C ELREQ, UAX #29                                                                                  | `words.test.ts`, `sentences.test.ts`                                                                                                                                                                                                                                                                           |

When a new Unicode or CLDR release changes something, these tests fail. Update the data, then the version constant.

## Module format

Packages are ESM only, with an `exports` map whose entry condition is `default`. Node.js 22.12+ (and 20.19+) can `require()` ESM, so CommonJS consumers work without a second build and without the dual-package hazard of shipping two copies. Bundlers (Vite, webpack, Rollup, esbuild) resolve the same entry. `scripts/verify-packages.mjs` checks both `import` and `require()` against the built output.

During development, packages resolve each other's TypeScript sources through the `@ethiopic/source` export condition, so tests and type checks never use a stale `dist/`.

## Builds

Each package builds with plain `tsc`: one `.js`, `.d.ts` and source map per module, which keeps tree shaking precise and stack traces readable. Turborepo orders and caches tasks. The `transit` task lets lint, typecheck and test depend on workspace packages without building them first.
