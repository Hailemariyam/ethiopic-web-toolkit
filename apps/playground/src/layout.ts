import { h } from "./dom.js";

export type Page = "fonts" | "typography" | "keyboard" | "unicode" | "api";

const PAGES: readonly { page: Page; label: string; href: string }[] = [
  { page: "fonts", label: "Fonts", href: "./" },
  { page: "typography", label: "Typography", href: "./typography.html" },
  { page: "keyboard", label: "Keyboard", href: "./keyboard.html" },
  { page: "unicode", label: "Unicode", href: "./unicode.html" },
  { page: "api", label: "API", href: "./api.html" },
];

/** The header shared by the playground's pages, with links between them. */
export function siteHeader(current: Page, title: string, summary: string): HTMLElement {
  return h("header", { class: "site-header" }, [
    h("div", { class: "brand" }, [
      h("span", { class: "brand-mark", text: "ፊ", attrs: { "aria-hidden": "true", lang: "am" } }),
      h("div", { class: "brand-text" }, [h("h1", { text: title }), h("p", { text: summary })]),
      h(
        "nav",
        { class: "site-nav", attrs: { "aria-label": "Playground pages" } },
        PAGES.map(({ page, label, href }) =>
          h("a", {
            text: label,
            attrs: { href, "aria-current": page === current ? "page" : undefined },
          }),
        ),
      ),
    ]),
  ]);
}

export function siteFooter(text: string): HTMLElement {
  return h("footer", { class: "site-footer" }, [h("p", { text })]);
}
