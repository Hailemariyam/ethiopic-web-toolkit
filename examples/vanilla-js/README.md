# Plain JavaScript example

The toolkit without a framework, built with Vite.

- [`src/main.ts`](src/main.ts) attaches a keyboard to a textarea with `attachKeyboard` from `@ethiopic/keyboard/dom`, with an on/off button. The textarea fires ordinary `input` events, which update word and character counts from `@ethiopic/text-utils`.
- [`index.html`](index.html) wraps a name field in `<ethiopic-keyboard>` from `@ethiopic/web-components`: markup only, no script per field.
- A number field shows its value in Ethiopic numerals with `formatEthiopicNumber`.
- The general-web typography preset is applied with `adoptTypographyStylesheet`. The Noto Sans Ethiopic variable font is self-hosted from `@fontsource-variable/noto-sans-ethiopic`.

The production build carries a strict Content-Security-Policy ([`vite.config.ts`](vite.config.ts)): `script-src 'self'; style-src 'self'`, with no `'unsafe-inline'`. The toolkit works under it.

```sh
pnpm exec turbo run dev --filter=@ethiopic/example-vanilla-js
```
