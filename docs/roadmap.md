# Roadmap

The toolkit is built in the seven phases of the SRS (§18). Each phase ends with its deliverables tested, documented and passing `pnpm check`.

## Phase 1: Foundation ✅ (2026-12-17)

- [x] pnpm 12 monorepo with a version catalog, Turborepo, strict TypeScript
- [x] Shared tooling: TypeScript presets, ESLint config, Vitest config with 90% coverage thresholds
- [x] `@ethiopic/core`: Unicode block data, code point helpers, language definitions, keyboard layout contract and registry, layered configuration, events, errors
- [x] Package publishing conventions and `scripts/verify-packages.mjs` (exports, `import` and `require()`, framework independence, dependency rules)
- [x] CI pipeline (format, lint, typecheck, tests with coverage, build, package verification on Node 22 and 24) and a Changesets release workflow
- [x] Contribution guidelines, code of conduct, security policy, pull request template
- [x] Initial documentation: architecture, package conventions, standards references
- [ ] GitHub repository created and pushed (waiting on the maintainer)
- [ ] Code of conduct contact address (waiting on the maintainer)

## Phase 2: Font library ✅ (2026-12-17)

- [x] Research Ethiopic fonts and verify each licence and source: seven web fonts (Noto Sans Ethiopic, Noto Serif Ethiopic, Menbere, Abyssinica SIL, Hibur Mono, Agbalumo, Google Sans) from the google/fonts repository at pinned commits, and three system fonts (Kefa, Ebrima, Nyala) from the vendors' font lists
- [x] Font metadata schema and validation: name, category, weights, styles, formats, languages, licence, source, variable axes, Unicode coverage, verification references; `https:`-only URLs
- [x] Catalog, with weights, axes, versions, coverage and language support measured from SHA-256-pinned font files by the package's own inspector (cross-checked against fontTools), and `measure:check` in CI
- [x] Font inspector for TTF, OTF, WOFF and WOFF2 (`@ethiopic/fonts/inspect`), hardened against hostile files
- [x] Font loading utilities: `@font-face` and font stack generation, Ethiopic `unicode-range`, preload links, Google Fonts URLs, Fontsource imports, a browser loader (`@ethiopic/fonts/dom`)
- [x] Licence helpers (SRS §8.4 classes, Reserved Font Names, attribution), with the Fontsource subsets measured against the originals
- [x] Font playground (`apps/playground`) under a strict CSP with Trusted Types, with Playwright and axe tests
- [x] Font documentation: package README and the [font guide](fonts.md)

## Phase 3: Typography engine ✅ (2026-12-17)

- [x] `createTypography` with separate Latin and Ethiopic settings: family and fallbacks, weights, line height, letter and word spacing, line breaking, emphasis, font synthesis, underlines, headings; validated, with warnings for settings that may not render as intended
- [x] Size scale (rem), weight tokens, alignment, measure, tabular digits, kerning
- [x] Six presets: general web, government documents, administrative dashboards, educational, editorial, formal reports, each with a written rationale (ELReq, WCAG 2.2, measured letter heights), in a registry for custom presets
- [x] CSS variable generation and a stylesheet that selects settings by `lang`: zero specificity, optional scope, layer and prefix, never sets `direction` or `unicode-bidi`
- [x] Mixed Amharic and English rendering tests with real text (UDHR Articles 1 and 3) in Chrome, Firefox and WebKit: per-script settings, fonts actually drawn, emphasis, line breaking, word spacing, justification, text direction
- [x] Typography playground page, with letter-height measurement and generated code
- [x] Typography documentation: package README, the [typography guide](typography.md) and the [standards notes](../standards/typography/README.md)

## Phase 4: Keyboard engine (in progress)

Done on 2026-12-17, except where marked. The open items depend on things outside the code: references for two layouts and a second contributor.

- [x] Layout research and mapping specifications ([protocol](../standards/keyboard-layouts/README.md)): the [Amharic mnemonic specification](../standards/keyboard-layouts/amharic-mnemonic.md), with a source for every rule; research notes for [Power Geez](../standards/keyboard-layouts/power-geez.md) and [Visual Geez](../standards/keyboard-layouts/visual-geez.md)
- [x] `@ethiopic/keyboard`: a rule-based layout engine (longest match on the text before the caret, invisible stops), validated custom layouts, the shared layout registry
- [x] Live input (`@ethiopic/keyboard/dom`) for inputs, textareas and contenteditable: caret and selection kept, the browser's undo, Backspace, optional paste conversion, input method composition and dictation left alone
- [x] Programmatic `convertText`, giving the same result as live typing
- [x] Amharic mnemonic layout, following the Geʾez Frontier Foundation's open specification and Keyman keyboard 3.3, with reference fixtures from its documentation and source
- [x] Verification of the Amharic mnemonic layout: `pnpm verify:keyman` types every fixture and 2,500 random sequences into KeymanWeb with the reference keyboard (protocol step 4), with no difference (2026-12-18)
- [ ] Power Geez and Visual Geez: blocked until an authentic reference (a licensed copy of a named version, or the vendor's documentation) is available
- [ ] Standard Ethiopic (ES 3449:2008): blocked until a copy of the standard is available
- [x] Playwright tests of live typing in Chromium
- [x] Playwright tests in Firefox and WebKit
- [x] Keyboard playground page: layout choice, Ethiopic/Latin switch, text field and editable area, Unicode display, conversion, key chart
- [x] Keyboard documentation: package README, the [keyboard guide](keyboard.md) and the layout specifications

## Phase 5: Text utilities

- [x] Ethiopic detection, script analysis and script runs with language tags
- [x] Character classification from the Unicode 17.0 Character Database (generator pinned by SHA-256): names, categories, kinds, code chart groups, numeral values, vowel orders of the syllable matrix, checked per code point against the names
- [x] Validation: lone surrogates, noncharacters, unassigned Ethiopic code points, private use, controls, defective combining sequences, ፡፡ full stops
- [x] Non-destructive normalization (NFC/NFD, no folding of distinct syllables, opt-in ፡፡ → ። per W3C ELREQ)
- [x] Ethiopic numeral conversion both ways (CSS Counter Styles §7.2, checked against CLDR `%ethiopic` for 1–100,000 and 20,000 samples below 10¹⁸)
- [x] Ethiopic-aware word and sentence segmentation; grapheme-safe counting, slicing, truncation
- [x] Unicode documentation: [text utilities guide](text-utils.md), [standards/unicode](../standards/unicode/README.md)
- [x] Unicode playground (`unicode.html`): character inspection, problems, normalization, numerals, segmentation

## Phase 6: Framework integrations

- [x] `@ethiopic/react` hooks: `useEthiopicKeyboard`, `useEthiopicLanguage`, `useTypographyStylesheet`
- [x] `@ethiopic/vue` composables, the `v-ethiopic-keyboard` directive and a plugin
- [x] `@ethiopic/web-components`: `<ethiopic-keyboard>`, defined on request so that server rendering can import it
- [x] `@ethiopic/typography/dom`: `adoptTypographyStylesheet` (constructed stylesheets, CSP-safe)
- [x] Lifecycle, cleanup, runtime configuration and SSR tests (jsdom, `react-dom/server`, `vue/server-renderer`)
- [x] [Framework guide](frameworks.md): plain JavaScript, React, Next.js, Vue, Nuxt, Vite
- [x] [Examples](../examples/README.md): vanilla JS, React, Vue, Next.js, a fictional government portal, each tested in three engines

## Phase 7: Public release

- [x] [Documentation site](../apps/docs) (VitePress), built from the guides, standards and package READMEs, with link and heading checks. The READMEs and the TSDoc in the published type declarations are the API reference, so there is no separate TypeDoc site to keep in step
- [x] Playground API page (`api.html`): try the conversion and text functions, generate typography CSS, copy integration code for each framework
- [x] Issue forms (bugs, features, keyboard-layout evidence), pull request template, security policy, code of conduct
- [x] Release notes: changesets, with a CHANGELOG per package; first release 0.1.0
- [x] Browser support worked out from the built code ([browser-support.md](browser-support.md)) and checked in CI
- [ ] npm publication (needs the `@ethiopic` npm scope and an `NPM_TOKEN` secret, see `.github/workflows/release.yml`)

## Before 1.0

- [ ] Power Geez and Visual Geez layouts, verified against authentic references ([status](../standards/keyboard-layouts/README.md))
- [ ] Feedback from projects that use the toolkit
