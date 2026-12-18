# Examples

Small, complete apps that use the toolkit the way a real project would. Each one is tested in Chromium, Firefox and WebKit against its production build ([`e2e/`](e2e/)).

| Example                                 | Shows                                                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Plain JavaScript](vanilla-js/)         | `attachKeyboard`, the `<ethiopic-keyboard>` element, word and character counts, Ethiopic numerals, and typography applied at run time. No framework                   |
| [React](react/)                         | `useEthiopicKeyboard` on a controlled textarea, `useEthiopicLanguage`, and a typography preset switcher with `useTypographyStylesheet`                                |
| [Vue](vue/)                             | The `v-ethiopic-keyboard` directive, `useEthiopicKeyboard` with `v-model`, language state and a preset switcher                                                       |
| [Next.js](next-js/)                     | A Server Component that renders Ethiopic numerals on the server, a Client Component that attaches the keyboard after hydration, and typography CSS made at build time |
| [Government portal](government-portal/) | A fictional bilingual application form: one keyboard per Ethiopic field, validation with an accessible error summary, and the government-documents preset             |

## Run one

From the repository root:

```sh
pnpm install
pnpm exec turbo run dev --filter=@ethiopic/example-react
```

Turbo builds the toolkit's packages first. Use the package name from the example's `package.json`. To serve the production build instead, run `pnpm exec turbo run build --filter=@ethiopic/example-react`, then `pnpm --filter @ethiopic/example-react preview` (or `start` for Next.js).

## Test them

```sh
pnpm exec turbo run build --filter="./examples/*"
pnpm test:examples                       # all three engines
pnpm test:examples --project=firefox     # one engine
```

The tests check typing, the Content-Security-Policy of each Vite build (no `'unsafe-inline'`, no `'unsafe-eval'`), console errors, requests to other origins, and WCAG 2.2 AA rules with axe.

## Using an example in your own project

The examples depend on the workspace's packages (`workspace:*`). Copy an example out and replace those with versions from npm. Everything else in them is ordinary project setup.
