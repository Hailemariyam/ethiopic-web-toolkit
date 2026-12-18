# Introduction

The **Ethiopic Web Toolkit** (in full, the Ethiopic Web Standards & Typography Toolkit) is open-source infrastructure for Ethiopic script on the web. It covers keyboard input, fonts, typography, Unicode text handling and framework integrations.

Government systems, banks, universities, hospitals and businesses build web applications that need Ethiopic text. Each team ends up solving the same problems again: keyboard input that coexists with native input methods, finding and licensing fonts, typography that suits Ethiopic as well as Latin text, and Unicode-safe text handling. The toolkit solves them once, in small packages that work with any framework.

It is **not** a UI component library, an application or an operating-system keyboard. It is the layer underneath them.

## Packages

| Package                                                     | Purpose                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------- |
| [`@ethiopic/core`](../packages/core.md)                     | Unicode data, languages, layout registry, configuration, events  |
| [`@ethiopic/keyboard`](../packages/keyboard.md)             | Keyboard engine, live typing, conversion, custom layouts         |
| [`@ethiopic/fonts`](../packages/fonts.md)                   | Font catalog with verified metadata and licences, font loading   |
| [`@ethiopic/typography`](../packages/typography.md)         | Typography configuration, presets, CSS variables and stylesheets |
| [`@ethiopic/text-utils`](../packages/text-utils.md)         | Detection, validation, normalization, numerals, segmentation     |
| [`@ethiopic/react`](../packages/react.md)                   | React hooks: typing, language state, typography                  |
| [`@ethiopic/vue`](../packages/vue.md)                       | Vue composables, a directive and a plugin                        |
| [`@ethiopic/web-components`](../packages/web-components.md) | The `<ethiopic-keyboard>` custom element                         |

`core`, `keyboard` and `text-utils` have no third-party runtime dependencies, and only `react` and `vue` depend on a framework, as a peer dependency. Every package is typed, tree-shakeable and documented in its README, which these pages include as the API reference.

## Principles

- **Unicode only.** Text is stored and exchanged as standard Unicode. Nothing depends on legacy font encodings.
- **Verified data.** Unicode tables come from the Unicode Character Database, numerals are checked against CLDR, font metadata is measured from the font files, and the keyboard layout is checked against its reference implementation. See [Standards](../standards/index.md).
- **Framework independent.** The core packages run in any JavaScript environment. Framework adapters are thin layers over them.
- **Respect for the platform.** Native input methods, undo, screen readers and `lang` attributes keep working. Ethiopic is written left to right, and the toolkit never changes text direction.
- **Secure by default.** No network requests the application didn't ask for, no evaluated data, no HTML from strings, and no `'unsafe-inline'` or `'unsafe-eval'` needed.
- **Licences respected.** Fonts keep their own licences, which the catalog records. The toolkit distributes no font it may not distribute.

## Status

The packages are at **0.x**. Their APIs are tested and documented, and they may still change before 1.0. Each package's `CHANGELOG.md` lists its changes.

The keyboard package ships one layout, **Amharic mnemonic**, which follows the Geʾez Frontier Foundation's open specification and is verified against its reference implementation. **Power Geez** and **Visual Geez** layouts will ship only after each mapping has been verified against authentic references, which aren't available yet. Their pages explain what is needed: [Power Geez](../standards/keyboard-layouts/power-geez.md), [Visual Geez](../standards/keyboard-layouts/visual-geez.md).

Version 1.0 depends on that verification, and on feedback from projects that use the toolkit. The [roadmap](../contributing/roadmap.md) tracks the rest.

## Browser support

The packages work in Chrome and Edge 85, Firefox 79 (87 for live typing), and Safari 14, on desktop and mobile. [Browser support](./browser-support.md) lists the minimum version for each entry point, worked out from the code it loads. The end-to-end tests run in Chromium, Firefox and WebKit.
