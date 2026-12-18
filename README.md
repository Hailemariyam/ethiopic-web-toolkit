# Ethiopic Web Toolkit

**Ethiopic Web Standards & Typography Toolkit**: open-source infrastructure for Ethiopic script on the web, covering keyboard input, fonts, typography, Unicode utilities and framework integrations.

_Empowering Ethiopic on the Web._

[![CI](https://github.com/Hailemariyam/ethiopic-web-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/Hailemariyam/ethiopic-web-toolkit/actions/workflows/ci.yml)

**[Documentation](https://hailemariyam.github.io/ethiopic-web-toolkit/)** · **[Playground](https://hailemariyam.github.io/ethiopic-web-toolkit/playground/)** · [Examples](examples/README.md) · [Contributing](CONTRIBUTING.md)

Government systems, banks, universities, hospitals and businesses build web applications that need Ethiopic text. Each team ends up solving the same problems again: keyboard input that coexists with native input methods, finding and licensing fonts, typography that suits Ethiopic as well as Latin text, and Unicode-safe text handling. This toolkit solves them once, in small packages that work with any framework.

It is **not** a UI component library, an application, or an operating-system keyboard. It is the layer underneath them.

## Status

**Version 0.1.0.** Every package the specification describes is built, tested in Chromium, Firefox and WebKit, and documented. The APIs may still change before 1.0. See the [roadmap](docs/roadmap.md).

The packages aren't on npm yet. Until they are, clone the repository, run `pnpm install && pnpm build`, and start from the [examples](examples/README.md).

| Package                                               | Purpose                                                         | Status          |
| ----------------------------------------------------- | --------------------------------------------------------------- | --------------- |
| [`@ethiopic/core`](packages/core)                     | Unicode data, languages, layout registry, configuration, events | Available (0.x) |
| [`@ethiopic/fonts`](packages/fonts)                   | Font catalog with verified metadata and licences, font loading  | Available (0.x) |
| [`@ethiopic/typography`](packages/typography)         | Typography configuration, presets, CSS variables                | Available (0.x) |
| [`@ethiopic/keyboard`](packages/keyboard)             | Keyboard engine, live typing, conversion, custom layouts        | Available (0.x) |
| [`@ethiopic/text-utils`](packages/text-utils)         | Detection, validation, normalization, numerals, segmentation    | Available (0.x) |
| [`@ethiopic/react`](packages/react)                   | React hooks: typing, language state, typography                 | Available (0.x) |
| [`@ethiopic/vue`](packages/vue)                       | Vue composables and directive                                   | Available (0.x) |
| [`@ethiopic/web-components`](packages/web-components) | `<ethiopic-keyboard>` custom element                            | Available (0.x) |

The keyboard package ships one layout, Amharic mnemonic, which follows the Geʾez Frontier Foundation's open specification and is verified against its reference implementation. Power Geez and Visual Geez layouts will ship only after each mapping has been verified against authentic references, which aren't available yet (see [standards/keyboard-layouts](standards/keyboard-layouts/README.md)). Version 1.0 waits for them. If you have such a reference, please [open an issue](https://github.com/Hailemariyam/ethiopic-web-toolkit/issues/new?template=keyboard_layout.yml).

## Quick look

```ts
import { getLanguageRegistry, isEthiopicCodePoint, toCodePoints } from "@ethiopic/core";

toCodePoints("ኢትዮጵያ").every(isEthiopicCodePoint); // true
getLanguageRegistry().get("ti")?.nativeName; // "ትግርኛ"
```

```ts
import {
  createFontStack,
  ETHIOPIC_SYSTEM_FALLBACKS,
  findFonts,
  FONT_FAMILIES,
} from "@ethiopic/fonts";

findFonts(FONT_FAMILIES, { category: "serif", language: "ti" }).map((font) => font.family);
// ["Noto Serif Ethiopic", "Abyssinica SIL"]
createFontStack(["Noto Serif Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "serif"]);
// '"Noto Serif Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", serif'
```

```ts
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: "government-documents" });
typography.config.ethiopic.lineHeight; // 1.9
typography.config.latin.lineHeight; // 1.6
typography.toStylesheet(); // CSS that picks the settings from each element's lang
```

```ts
import { convertText } from "@ethiopic/keyboard";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

convertText("selam:: Tiena ysTlN", { layout: "amharic-mnemonic" }); // "ሰላም። ጤና ይስጥልኝ"
attachKeyboard(textarea, { layout: "amharic-mnemonic" }); // live typing, with undo and input methods intact
```

```ts
import { formatEthiopicNumber, isEthiopic, splitWords } from "@ethiopic/text-utils";

isEthiopic("ሰላም 2026!"); // true
formatEthiopicNumber(1984); // "፲፱፻፹፬"
splitWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // ["ሰላም", "ዓለም", "በ፲፱፻፹፬", "ዓ.ም."]
```

```tsx
import { useEthiopicKeyboard } from "@ethiopic/react";

const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
<textarea ref={ref} lang="am" />;
```

The [playground](apps/playground) previews every font in the catalog and every typography setting on real Amharic and English text, and lets you type with the keyboard layouts. The [font guide](docs/fonts.md) covers choosing, hosting and licensing Ethiopic fonts, the [typography guide](docs/typography.md) covers presets, mixed-language text and what browsers do with Ethiopic, the [keyboard guide](docs/keyboard.md) covers adding Ethiopic typing to a page and writing layouts, the [text utilities guide](docs/text-utils.md) covers checking, storing, searching and displaying Ethiopic text, and the [framework guide](docs/frameworks.md) covers React, Next.js, Vue, Nuxt, Vite and plain JavaScript. The [examples](examples/README.md) are small complete apps for each.

## Principles

- **Framework independent at the core.** Core packages don't use React, Vue or the DOM. The build enforces this, and adapters wrap the core.
- **Unicode only.** No legacy font encodings. Data tables are checked against the Unicode Character Database and CLDR in the test suite.
- **Verified, not assumed.** Keyboard mappings, font metadata and font licences each record their sources. Unverified data is labelled as such.
- **Lightweight.** No runtime dependencies in the core, keyboard and text packages. Everything is tree-shakeable.
- **Accessible.** Native input methods, screen readers and correct `lang` attributes are preserved.

## Repository

```text
packages/    publishable packages (@ethiopic/*)
apps/        the playground and the documentation site
examples/    example apps: plain JavaScript, React, Vue, Next.js, a government form
tooling/     shared TypeScript, ESLint and Vitest presets
standards/   Unicode, keyboard-layout, typography and accessibility references the code follows
docs/        architecture, package conventions, font and typography guides, roadmap
scripts/     repository checks
```

## Development

Requires Node.js 22.12+ and pnpm 12.

```sh
pnpm install
pnpm check          # lint, typecheck, tests with coverage, build, package and browser-support checks, formatting
pnpm test           # tests only
pnpm build
pnpm playground     # font and typography playground (development server)
pnpm test:e2e       # playground end-to-end and accessibility tests (Playwright)
pnpm test:examples  # the examples' end-to-end tests (build them first)
```

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

The source code is [MIT](LICENSE). Fonts keep their own licences, which the font catalog records with each font.
