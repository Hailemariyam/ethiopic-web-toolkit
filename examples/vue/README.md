# Vue example

[`@ethiopic/vue`](../../packages/vue/README.md) in a Vite app.

- [`src/main.ts`](src/main.ts) installs `EthiopicPlugin`, which registers the `v-ethiopic-keyboard` directive.
- [`src/App.vue`](src/App.vue) uses the directive on a subject field, and `useEthiopicKeyboard` on a textarea bound with `v-model`. A checkbox bound to the composable's `enabled` ref switches typing off and on.
- `useEthiopicLanguage` sets the fields' `lang`, and a select switches the typography preset through `useTypographyStylesheet`.

`pnpm typecheck` runs `vue-tsc`, which checks the template as well as the script.

```sh
pnpm exec turbo run dev --filter=@ethiopic/example-vue
```
