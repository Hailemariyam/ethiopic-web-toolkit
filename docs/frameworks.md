# Using the toolkit with frameworks

How to add Ethiopic typing, typography and language settings to a page built with plain JavaScript, React, Vue, Next.js, Nuxt or Vite. The packages are documented in their READMEs: [`@ethiopic/keyboard`](../packages/keyboard/README.md), [`@ethiopic/react`](../packages/react/README.md), [`@ethiopic/vue`](../packages/vue/README.md) and [`@ethiopic/web-components`](../packages/web-components/README.md). Working projects are in [`examples/`](../examples).

## Which package to use

| You write              | Typing in a field                                                   | Typography                                       | Language state        |
| ---------------------- | ------------------------------------------------------------------- | ------------------------------------------------ | --------------------- |
| Plain JavaScript       | `attachKeyboard` from `@ethiopic/keyboard/dom`                      | `adoptTypographyStylesheet`, or a built CSS file | `getGlobalConfig()`   |
| HTML, or any framework | `<ethiopic-keyboard>` from `@ethiopic/web-components`               | A built CSS file                                 | `getGlobalConfig()`   |
| React, Next.js         | `useEthiopicKeyboard` from `@ethiopic/react`                        | `useTypographyStylesheet`, or a built CSS file   | `useEthiopicLanguage` |
| Vue, Nuxt              | `useEthiopicKeyboard` or `v-ethiopic-keyboard` from `@ethiopic/vue` | `useTypographyStylesheet`, or a built CSS file   | `useEthiopicLanguage` |

They all share one engine and one configuration. A layout registered with `getKeyboardLayouts().register()` and a setting changed with `configure()` apply everywhere.

Whatever you use, the browser does the editing. Converted keystrokes go through the browser's own editing command, which fires the usual `input` events. React's `onChange`, Vue's `v-model`, form libraries and undo all see ordinary typing.

## Plain JavaScript

```js
import { configure } from "@ethiopic/core";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

configure({ keyboard: { layout: "amharic-mnemonic" } });

const keyboard = attachKeyboard(document.querySelector("#message"));
document.querySelector("#typing").addEventListener("click", (event) => {
  event.currentTarget.setAttribute("aria-pressed", String(keyboard.toggle()));
});
```

Call `keyboard.destroy()` when the field goes away. Or let the custom element do that for you:

```html
<ethiopic-keyboard layout="amharic-mnemonic">
  <textarea id="message" lang="am"></textarea>
</ethiopic-keyboard>
<script type="module">
  import { defineEthiopicElements } from "@ethiopic/web-components";
  defineEthiopicElements();
</script>
```

## Typography as a CSS file

Every framework can use a stylesheet generated at build time. It is in the first paint and the server-rendered HTML, and it needs nothing from a Content Security Policy:

```js
// scripts/typography.mjs: run it before the build, for example from "prebuild" in package.json.
import { writeFile } from "node:fs/promises";
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: "general-web" });
await writeFile("src/typography.css", typography.toStylesheet());
```

Import `src/typography.css` as you import other CSS. Choose `useTypographyStylesheet` or `adoptTypographyStylesheet` instead when users can change the settings while the page is open.

The stylesheet names fonts but doesn't load them. Load the font files with `@font-face` rules from [`@ethiopic/fonts`](../packages/fonts/README.md), or from your own CSS; the [font guide](fonts.md) covers hosting and licences.

## Vite

The packages are ES modules with type declarations and no build step of their own, so Vite needs no configuration for them. Two things to know:

- **Vue templates:** if you use `<ethiopic-keyboard>` in Vue templates rather than `@ethiopic/vue`, tell the compiler it's a custom element: `vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("ethiopic-") } } })`.
- **Content Security Policy:** the packages never need `'unsafe-eval'` or `'unsafe-inline'`. A production build serves the typography as a file or a constructed stylesheet, so `style-src 'self'` is enough. Vite's development server injects inline styles, so test a strict policy against `vite preview`, as the [playground](../apps/playground) and the [examples](../examples/README.md) do.

## React

```tsx
import { useEthiopicKeyboard } from "@ethiopic/react";

export function Message() {
  const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
  return (
    <>
      <textarea ref={ref} lang="am" aria-label="Message" />
      <button type="button" aria-pressed={enabled} onClick={toggle}>
        Ethiopic typing
      </button>
    </>
  );
}
```

The keyboard is attached when the element mounts and removed when it unmounts, so conditional rendering, lists and Strict Mode's double effects are handled. Controlled fields work: `onChange` receives the converted text. See the [`@ethiopic/react` README](../packages/react/README.md) for the options, `useEthiopicLanguage` and `useTypographyStylesheet`.

## Next.js

The hooks work in Client Components. In the App Router, start the file of any component that calls them with `"use client"`:

```tsx
// app/message.tsx
"use client";

import { useEthiopicKeyboard } from "@ethiopic/react";

export function Message() {
  const { ref } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
  return <textarea ref={ref} lang="am" aria-label="Message" />;
}
```

Server Components can render that component as usual. During server rendering the hooks attach nothing, and the keyboard is attached after hydration.

For typography, import a generated CSS file in the root layout (see [Typography as a CSS file](#typography-as-a-css-file)), and set the page language there:

```tsx
// app/layout.tsx
import "./typography.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="am">
      <body>{children}</body>
    </html>
  );
}
```

## Vue

```vue
<script setup lang="ts">
import { useEthiopicKeyboard } from "@ethiopic/vue";

const { target, enabled } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
</script>

<template>
  <textarea ref="target" lang="am" aria-label="Message"></textarea>
  <label><input v-model="enabled" type="checkbox" /> Ethiopic typing</label>
</template>
```

For a field that needs no state, use the directive: `<input v-ethiopic-keyboard="'amharic-mnemonic'" lang="am" />`. See the [`@ethiopic/vue` README](../packages/vue/README.md) for options given as refs, the plugin, `useEthiopicLanguage` and `useTypographyStylesheet`.

## Nuxt

Register the directive in a plugin:

```ts
// plugins/ethiopic.ts
import { EthiopicPlugin } from "@ethiopic/vue";

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(EthiopicPlugin);
});
```

The composables can be used in any component. During server rendering they attach nothing, and the directive renders no extra attributes. For typography, add a generated CSS file to `css` in `nuxt.config.ts`.

## Server rendering and the configuration

The global configuration (`configure`, `getGlobalConfig`) lives in one module. On a server it is shared by every request. Set it once at startup, as defaults, and don't change it while handling a request. For a setting that differs per user, such as the language, create a store per request with `createCoreConfig()` and pass it as the `config` option of `useEthiopicLanguage`, through your framework's context or `provide`/`inject`.
