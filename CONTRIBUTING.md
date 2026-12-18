# Contributing

Thank you for helping make Ethiopic a straightforward part of web development. Contributions of every kind are welcome: code, keyboard-layout research, font metadata, typography research, documentation, tests and bug reports.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development environment

- Node.js 22.12 or later (CI runs 22 and 24)
- pnpm 12 (`corepack enable` picks up the version in `package.json`)

```sh
pnpm install
pnpm check
```

| Command                         | What it does                                                               |
| ------------------------------- | -------------------------------------------------------------------------- |
| `pnpm build`                    | Builds every package, app and example                                      |
| `pnpm test`                     | Runs every unit test suite                                                 |
| `pnpm test:coverage`            | Unit tests with coverage; core logic must keep ≥ 90%                       |
| `pnpm lint` / `pnpm typecheck`  | ESLint and TypeScript                                                      |
| `pnpm verify:packages`          | Checks built packages as a consumer sees them (run after `build`)          |
| `pnpm verify:browser-support`   | Checks that docs/browser-support.md matches the built code (after `build`) |
| `pnpm test:e2e`                 | The playground's end-to-end and accessibility tests in three browsers      |
| `pnpm test:examples`            | The examples' end-to-end tests (build the examples first)                  |
| `pnpm verify:keyman`            | Types every Amharic test sequence into the reference keyboard (KeymanWeb)  |
| `pnpm playground` / `pnpm docs` | Development servers for the playground and the documentation site          |
| `pnpm format`                   | Formats with Prettier                                                      |
| `pnpm check`                    | Everything the CI quality job runs                                         |

Work on a single package with a filter: `pnpm --filter @ethiopic/core test`.

## Before you write code

Read [docs/architecture.md](docs/architecture.md) and [docs/package-conventions.md](docs/package-conventions.md). In short:

- Core packages (`core`, `keyboard`, `text-utils`, `fonts`, `typography`) and `web-components` must not depend on a UI framework. Framework code belongs in `react` and `vue`, which take their framework as a peer dependency.
- `core`, `keyboard` and `text-utils` take no third-party runtime dependencies.
- Public APIs are typed, documented with TSDoc, and validated where they accept user input.

## Data needs sources

The toolkit's value depends on its data being right. Every pull request that adds or changes data must say where the data comes from:

- **Unicode data** comes from the Unicode Character Database, and tests compare it with the JavaScript engine's own Unicode data.
- **Language data** (names, default scripts) comes from CLDR. Leave a native name out rather than guess it; if you add one that CLDR lacks, cite your source.
- **Keyboard layouts** follow the verification protocol in [standards/keyboard-layouts](standards/keyboard-layouts/README.md). Never reproduce proprietary software or documentation; describe observed behaviour in your own test fixtures.
- **Fonts** need a verified licence and an original distribution source. Don't add a font file to the repository unless its licence allows redistribution.

## Tests

- Unit tests sit next to the code (`src/foo.test.ts`) and run with Vitest. Browser code is tested in jsdom, and each framework adapter also renders on the server.
- Test with real Ethiopic text, not only Latin placeholders.
- Fix a bug by writing the failing test first.
- Behaviour that depends on real browsers (typing, undo, input methods, fonts, the Content Security Policy) is tested with Playwright in Chromium, Firefox and WebKit, against production builds of the [playground](apps/playground) and the [examples](examples/README.md). Each page is also checked with axe for WCAG 2.2 AA. Install the browsers once with `pnpm --filter @ethiopic/playground exec playwright install chromium firefox webkit`. Locally, Chromium tests use an installed Google Chrome.
- WebKit needs system libraries that Playwright installs on Ubuntu and Debian (`playwright install --with-deps webkit`). On other Linux distributions, run the WebKit tests in CI.

## Documentation

- Guides are in [docs/](docs), each package's README is its API reference, and the standards the code follows are in [standards/](standards/README.md).
- The [documentation site](apps/docs) is built from those files: `apps/docs/scripts/sync.mjs` copies them and rewrites their links. Edit the files where they live, never `apps/docs/site`.
- Link to other files with relative paths. They work on GitHub and on the site, and the site build fails on a link to a missing file, page or heading.
- Public APIs have TSDoc comments, with an `@example` where the use isn't obvious.

## Changesets and versioning

The packages follow semantic versioning: MAJOR for breaking changes, MINOR for new features, PATCH for fixes. If your change affects a published package, run `pnpm changeset` and describe it for the release notes. Documentation-only and tooling-only changes need no changeset.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one concern.
3. Run `pnpm check` locally.
4. Fill in the pull request template, including the sources for any data you changed.

A maintainer reviews every pull request. Expect questions about sources and tests: that is how the toolkit stays trustworthy.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(core): add language registry`, `fix(keyboard): keep caret after paste`, `docs: …`, `chore: …`.

## Reporting security issues

Don't open a public issue. See [SECURITY.md](SECURITY.md).
