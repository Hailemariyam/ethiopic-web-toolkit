import type { DefaultTheme } from "vitepress";
import { defineConfig } from "vitepress";
import { BASE, PAGES, PLAYGROUND_URL, REPOSITORY } from "../scripts/pages.mjs";

const sourceOf = new Map(PAGES.map(([source, page]) => [page, source]));

/**
 * Heading ids made as GitHub makes them, so a link to a heading works on GitHub and on the site:
 * lowercase, punctuation and symbols removed, spaces made hyphens ("Next.js" → "nextjs").
 * Repeated headings get -1, -2 and so on, as on GitHub.
 */
function githubSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

const packages: DefaultTheme.NavItemWithLink[] = [
  "core",
  "keyboard",
  "fonts",
  "typography",
  "text-utils",
  "react",
  "vue",
  "web-components",
].map((name) => ({ text: `@ethiopic/${name}`, link: `/packages/${name}` }));

const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Introduction",
    items: [
      { text: "Introduction", link: "/guide/introduction" },
      { text: "Getting started", link: "/guide/getting-started" },
      { text: "Browser support", link: "/guide/browser-support" },
    ],
  },
  {
    text: "Keyboard",
    items: [
      { text: "Keyboard guide", link: "/keyboard/" },
      { text: "@ethiopic/keyboard", link: "/packages/keyboard" },
      { text: "Amharic mnemonic layout", link: "/standards/keyboard-layouts/amharic-mnemonic" },
      { text: "Power Geez (not yet)", link: "/standards/keyboard-layouts/power-geez" },
      { text: "Visual Geez (not yet)", link: "/standards/keyboard-layouts/visual-geez" },
    ],
  },
  {
    text: "Fonts",
    items: [
      { text: "Font guide", link: "/fonts/" },
      { text: "@ethiopic/fonts", link: "/packages/fonts" },
    ],
  },
  {
    text: "Typography",
    items: [
      { text: "Typography guide", link: "/typography/" },
      { text: "@ethiopic/typography", link: "/packages/typography" },
    ],
  },
  {
    text: "Text utilities",
    items: [
      { text: "Text utilities guide", link: "/text-utils/" },
      { text: "@ethiopic/text-utils", link: "/packages/text-utils" },
    ],
  },
  {
    text: "Frameworks",
    items: [
      { text: "Framework guide", link: "/frameworks/" },
      { text: "@ethiopic/react", link: "/packages/react" },
      { text: "@ethiopic/vue", link: "/packages/vue" },
      { text: "@ethiopic/web-components", link: "/packages/web-components" },
      { text: "Examples", link: "/frameworks/examples" },
    ],
  },
  {
    text: "Core",
    items: [{ text: "@ethiopic/core", link: "/packages/core" }],
  },
  {
    text: "Standards",
    items: [
      { text: "Overview", link: "/standards/" },
      { text: "Unicode", link: "/standards/unicode" },
      { text: "Typography", link: "/standards/typography" },
      { text: "Accessibility", link: "/standards/accessibility" },
      { text: "Keyboard layouts", link: "/standards/keyboard-layouts/" },
    ],
  },
  {
    text: "Contributing",
    items: [
      { text: "Contributing", link: "/contributing/" },
      { text: "Architecture", link: "/contributing/architecture" },
      { text: "Package conventions", link: "/contributing/package-conventions" },
      { text: "Roadmap", link: "/contributing/roadmap" },
      { text: "Security", link: "/contributing/security" },
      { text: "Code of conduct", link: "/contributing/code-of-conduct" },
    ],
  },
];

export default defineConfig({
  title: "Ethiopic Web Toolkit",
  description:
    "Keyboard input, fonts, typography and Unicode text utilities for Ethiopic script on the web.",
  lang: "en",
  base: BASE,
  srcDir: "site",
  cleanUrls: true,
  markdown: { anchor: { slugify: githubSlug } },
  // PLAYGROUND_URL may point at a local playground while previewing.
  ignoreDeadLinks: "localhostLinks",
  head: [["link", { rel: "icon", type: "image/svg+xml", href: `${BASE}favicon.svg` }]],
  // Pages copied from the repository are edited where they live, not in apps/docs/site.
  transformPageData(pageData) {
    const source =
      sourceOf.get(pageData.relativePath) ?? `apps/docs/pages/${pageData.relativePath}`;
    pageData.frontmatter.editUrl = `${REPOSITORY}/edit/main/${source}`;
  },
  themeConfig: {
    nav: [
      {
        text: "Guide",
        link: "/guide/introduction",
        activeMatch: "^/(guide|keyboard|fonts|typography|text-utils|frameworks)/",
      },
      { text: "Packages", items: packages },
      { text: "Standards", link: "/standards/", activeMatch: "^/standards/" },
      { text: "Contributing", link: "/contributing/", activeMatch: "^/contributing/" },
      { text: "Playground", link: PLAYGROUND_URL, target: "_self" },
    ],
    sidebar,
    outline: { level: [2, 3] },
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: REPOSITORY }],
    editLink: {
      // VitePress sends this function to the browser as source text, so it can only use its
      // argument: transformPageData (below) stores each page's address in its frontmatter.
      pattern: ({ frontmatter }) => String(frontmatter.editUrl),
      text: "Edit this page on GitHub",
    },
    footer: {
      message: "Source code released under the MIT License. Fonts keep their own licences.",
    },
  },
});
