# Package conventions

Every package under `packages/` follows these conventions. `scripts/verify-packages.mjs` checks the mechanical ones.

## Naming and layout

- Published packages are `@ethiopic/<name>`, with a lowercase kebab-case name.
- Workspace-only tooling packages (`@ethiopic/tsconfig`, `@ethiopic/eslint-config`, `@ethiopic/vitest-config`) are `"private": true` and live in `tooling/`.

```text
packages/<name>/
  src/
    index.ts           public entry: re-exports only
    <module>.ts
    <module>.test.ts   tests next to the code
  package.json
  tsconfig.json        typecheck (noEmit, source condition)
  tsconfig.build.json  emit to dist/
  eslint.config.js
  vitest.config.ts
  README.md            install, usage with real Ethiopic examples, API overview
  LICENSE
```

## package.json

```jsonc
{
  "name": "@ethiopic/<name>",
  "version": "0.0.0",
  "license": "MIT",
  "homepage": "https://hailemariyam.github.io/ethiopic-web-toolkit/packages/<name>",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/Hailemariyam/ethiopic-web-toolkit.git",
    "directory": "packages/<name>", // npm provenance checks it against the source
  },
  "bugs": "https://github.com/Hailemariyam/ethiopic-web-toolkit/issues",
  "type": "module",
  "sideEffects": false,
  "exports": {
    ".": {
      "@ethiopic/source": "./src/index.ts", // first: workspace-only, resolves sources in dev
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js", // import and require() (Node 22.12+)
    },
    "./package.json": "./package.json",
  },
  "files": ["dist", "src", "!src/**/*.test.*", "LICENSE"],
  "publishConfig": { "access": "public" },
}
```

- Third-party versions live once in the `catalog:` of `pnpm-workspace.yaml`. Workspace dependencies use `workspace:*`.
- Frameworks are `peerDependencies` of adapters, never `dependencies`.
- Browser-only code goes in its own subpath export (`./dom`), so the main entry stays usable without a DOM.

## TypeScript

- Extend `@ethiopic/tsconfig/library.json` (no DOM types) unless the package must touch the browser, then use `dom-library.json`.
- `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are on.
- Imports between modules use `.js` extensions (`NodeNext` resolution).

## API design

- **Factories over classes.** `createLayoutRegistry()`, `createConfigStore()`. Classes only for errors.
- **Validate input that comes from users.** Layouts, language and font definitions, and configuration are checked when they enter the toolkit. Report every issue (`ValidationError.issues`), with property paths.
- **Errors have stable codes.** Throw `EthiopicError` (or a subclass) with a code from `EthiopicErrorCode`. Add a code when callers need to branch on a new failure.
- **Immutable outputs.** Data tables and resolved configuration are frozen.
- **Pure where possible.** Anything that can be a function of its inputs (layouts, conversion, CSS generation) is pure. Side effects such as DOM, font loading and timers are isolated in thin, separately testable layers.
- **Unicode-safe.** Count and slice by code point, never by UTF-16 unit, when the text may contain Ethiopic Extended-B.
- **TSDoc on every export.** Say what it does, its units (code points vs units), and what it throws.

## Tests and coverage

- Vitest, `environment: "node"` unless DOM behaviour is under test.
- Coverage thresholds: 90% lines, statements, functions and branches (`COVERAGE_THRESHOLDS` in `tooling/testing`). Packages with core logic may not lower them. Adapters may, with a comment saying why.
- Test data against its source where one is available at runtime (Unicode regex properties, `Intl`).
- Browser behaviour (IME composition, selection, mobile input) is tested with Playwright, from Phase 4.

## Versioning and releases

- Semantic versioning. Packages start at `0.0.0`; the first changeset releases `0.1.0`. Breaking changes are allowed in `0.x` minors until 1.0, and every one is called out in its changeset.
- Every user-visible change to a published package needs a changeset (`pnpm changeset`).
- The Release workflow opens a "Version packages" pull request; merging it publishes to npm with provenance.
