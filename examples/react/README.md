# React example

[`@ethiopic/react`](../../packages/react/README.md) in a Vite app, in `StrictMode`.

- [`src/App.tsx`](src/App.tsx) passes `useEthiopicKeyboard`'s `ref` to a controlled textarea. `onChange` receives the converted text, so the counts and the preview below it update as you type.
- `useEthiopicLanguage` holds the page language (Amharic or Tigrinya) and sets the textarea's `lang`.
- A select switches the typography preset. `useMemo` keeps the typography object stable, and `useTypographyStylesheet` swaps the stylesheet.

```sh
pnpm exec turbo run dev --filter=@ethiopic/example-react
```
