# @ethiopic/typography

## 0.1.0

### Minor Changes

- First release of `@ethiopic/typography`: typography configuration with separate Ethiopic and Latin settings (font stacks, weights, line heights, spacing, line breaking, emphasis, font synthesis, underlines, headings), a rem size scale, and six presets (general web, government documents, administrative dashboards, educational, editorial, formal reports) whose values cite ELReq, WCAG 2.2 and measured letter heights. Generates CSS custom properties and a stylesheet that applies them by `lang`, with zero-specificity selectors and optional scope, cascade layer and prefix. It never sets `direction` or `unicode-bidi`. Options are validated, and settings that may not render as intended are reported as warnings.

  `@ethiopic/typography/dom` adds `adoptTypographyStylesheet`, which applies a typography's stylesheet to a document or shadow root as a constructed stylesheet (allowed by a strict Content Security Policy), with a nonce-able `<style>` fallback, and can update or remove it.
