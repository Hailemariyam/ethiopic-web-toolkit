// Which repository files become which pages of the site. scripts/sync.mjs copies them, and the
// VitePress config uses the same list for "Edit this page" links. Paths are relative to the
// repository root (sources) and to the site's source directory (pages).

/** @type {ReadonlyArray<readonly [source: string, page: string]>} */
export const PAGES = [
  ["docs/keyboard.md", "keyboard/index.md"],
  ["docs/fonts.md", "fonts/index.md"],
  ["docs/typography.md", "typography/index.md"],
  ["docs/text-utils.md", "text-utils/index.md"],
  ["docs/frameworks.md", "frameworks/index.md"],
  ["examples/README.md", "frameworks/examples.md"],
  ["docs/browser-support.md", "guide/browser-support.md"],
  ["packages/core/README.md", "packages/core.md"],
  ["packages/keyboard/README.md", "packages/keyboard.md"],
  ["packages/fonts/README.md", "packages/fonts.md"],
  ["packages/typography/README.md", "packages/typography.md"],
  ["packages/text-utils/README.md", "packages/text-utils.md"],
  ["packages/react/README.md", "packages/react.md"],
  ["packages/vue/README.md", "packages/vue.md"],
  ["packages/web-components/README.md", "packages/web-components.md"],
  ["standards/README.md", "standards/index.md"],
  ["standards/unicode/README.md", "standards/unicode.md"],
  ["standards/typography/README.md", "standards/typography.md"],
  ["standards/accessibility/README.md", "standards/accessibility.md"],
  ["standards/keyboard-layouts/README.md", "standards/keyboard-layouts/index.md"],
  [
    "standards/keyboard-layouts/amharic-mnemonic.md",
    "standards/keyboard-layouts/amharic-mnemonic.md",
  ],
  ["standards/keyboard-layouts/power-geez.md", "standards/keyboard-layouts/power-geez.md"],
  ["standards/keyboard-layouts/visual-geez.md", "standards/keyboard-layouts/visual-geez.md"],
  ["CONTRIBUTING.md", "contributing/index.md"],
  ["docs/architecture.md", "contributing/architecture.md"],
  ["docs/package-conventions.md", "contributing/package-conventions.md"],
  ["docs/roadmap.md", "contributing/roadmap.md"],
  ["SECURITY.md", "contributing/security.md"],
  ["CODE_OF_CONDUCT.md", "contributing/code-of-conduct.md"],
];

/** Repository files that are not copied, but whose links go to a page written for the site. */
export const ALIASES = { "README.md": "guide/introduction.md" };

/** Pages written for the site, in apps/docs/pages. */
export const SITE_PAGES_DIRECTORY = "apps/docs/pages";

export const REPOSITORY = "https://github.com/Hailemariyam/ethiopic-web-toolkit";

/** The site's base path, and the address of the playground it links to. */
export const BASE = process.env.DOCS_BASE ?? "/ethiopic-web-toolkit/";
export const PLAYGROUND_URL =
  process.env.PLAYGROUND_URL ?? "https://hailemariyam.github.io/ethiopic-web-toolkit/playground/";
