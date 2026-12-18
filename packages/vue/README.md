# @ethiopic/vue

Vue composables and a directive for Ethiopic text. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Live Ethiopic typing in your own fields.** `useEthiopicKeyboard` and `v-ethiopic-keyboard` work on any `<input>`, `<textarea>` or contenteditable element. They use the [`@ethiopic/keyboard`](../keyboard/README.md) engine, so the caret, the selection, undo, input methods and `v-model` keep working.
- **Reactive settings.** Options can be refs or getters, and the settings come back as refs: `v-model` on a checkbox switches Ethiopic typing.
- **Shared language state.** `useEthiopicLanguage` keeps every component in step with the configured language and gives you the right `lang` tag.
- **Typography.** `useTypographyStylesheet` adds an [`@ethiopic/typography`](../typography/README.md) stylesheet for the component's lifetime. It works under a strict Content Security Policy.
- **Safe on the server.** Nothing touches the DOM during server rendering, and everything is cleaned up when the component's scope ends.

```sh
pnpm add @ethiopic/vue
```

Vue 3.3 or later is a peer dependency. The [framework guide](../../docs/frameworks.md) covers Nuxt and Vite.

## Quick start

```vue
<script setup lang="ts">
import { useEthiopicKeyboard } from "@ethiopic/vue";

const { target, enabled } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
</script>

<template>
  <label for="message">Message</label>
  <textarea id="message" ref="target" lang="am"></textarea>
  <label><input v-model="enabled" type="checkbox" /> Ethiopic typing</label>
</template>
```

Typing `selam` gives ሰላም. Give the field a `lang` attribute, so that browsers, screen readers and the typography stylesheet know the text is Amharic.

## useEthiopicKeyboard

```ts
const keyboard = useEthiopicKeyboard(options?);
```

| Option         | Default                                        | Meaning                                                                                   |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `target`       | The returned `target` ref                      | The element to type in: a template ref or getter, or a component whose root element it is |
| `layout`       | The global `keyboard.layout` setting           | Layout id, or a layout object. One of the two is required.                                |
| `enabled`      | The global `keyboard.enabled` setting (`true`) | Whether typing is converted                                                               |
| `convertPaste` | `false`                                        | Whether pasted text is converted too                                                      |
| `registry`     | The shared registry with the built-in layouts  | Where layout ids are looked up                                                            |

`layout`, `enabled` and `convertPaste` can be plain values, refs or getters. When a ref or getter changes, the keyboard follows it.

| Returns                      | Meaning                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `target`                     | The element ref. Bind it with `ref="target"`                                                             |
| `layout`                     | Read-only ref to the current layout object (`layout.id`, `layout.name`)                                  |
| `enabled`, `convertPaste`    | Writable refs                                                                                            |
| `setLayout(idOrLayout)`      | Switches layout. Throws `EthiopicError` (`UNKNOWN_ID`) for an unknown id                                 |
| `setEnabled(on)`, `toggle()` | Switches conversion on or off                                                                            |
| `setConvertPaste(on)`        | Switches paste conversion                                                                                |
| `controller`                 | Ref to the [keyboard controller](../keyboard/README.md#live-typing), or `null` while there is no element |

The keyboard is attached after the element is mounted and removed, with all its event listeners, when the element goes away or the component (or effect scope) ends. Settings changed while there is no element apply when it comes back. Changes made through `controller` show up in the refs.

A layout picker:

```vue
<script setup lang="ts">
import { getKeyboardLayouts } from "@ethiopic/keyboard";
import { useEthiopicKeyboard } from "@ethiopic/vue";

const layouts = getKeyboardLayouts().list();
const { target, layout, setLayout } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
</script>

<template>
  <select :value="layout.id" @change="setLayout(($event.target as HTMLSelectElement).value)">
    <option v-for="entry in layouts" :key="entry.id" :value="entry.id">{{ entry.name }}</option>
  </select>
  <input ref="target" lang="am" />
</template>
```

`v-model` on the field works as usual: a converted keystroke fires an ordinary `input` event.

## v-ethiopic-keyboard

For fields that need no state in the component:

```vue
<script setup lang="ts">
import { vEthiopicKeyboard } from "@ethiopic/vue";
import { ref } from "vue";

const typing = ref(true);
</script>

<template>
  <input v-ethiopic-keyboard="'amharic-mnemonic'" lang="am" />
  <textarea
    v-ethiopic-keyboard="{ layout: 'amharic-mnemonic', enabled: typing }"
    lang="am"
  ></textarea>
</template>
```

The value is a layout id, or an object with `layout`, `enabled`, `convertPaste` and `registry`. Settings left out take their defaults. When the binding changes, the settings that changed are applied; settings that stay the same leave changes made through the controller alone. `getKeyboardController(element)` returns the controller of an element that has the directive.

To use the directive in every component without importing it, install the plugin:

```ts
import { EthiopicPlugin } from "@ethiopic/vue";

createApp(App).use(EthiopicPlugin).mount("#app");
```

## useEthiopicLanguage

```vue
<script setup lang="ts">
import { useEthiopicLanguage } from "@ethiopic/vue";

const { language, tag, definition } = useEthiopicLanguage();
</script>

<template>
  <select v-model="language">
    <option value="am">አማርኛ</option>
    <option value="ti">ትግርኛ</option>
  </select>
  <article :lang="tag">{{ definition?.name }}</article>
</template>
```

It follows the `language` setting of the [core configuration](../core/README.md), whether it changes here, through `configure()` or in another component. It returns:

- `language`: a writable computed ref. Setting it changes the configuration;
- `definition`: the language from the registry (`id`, `name`, `nativeName`, `tag`), or `undefined` for a language the registry doesn't know;
- `tag`: the tag for `lang` attributes. For Oromo written in Ethiopic, that is `om-Ethi`, not `om`, so browsers and screen readers pick Ethiopic;
- `setLanguage(tag)`: throws `ValidationError` for a value that isn't a BCP 47 tag.

Pass `{ config, registry }` to use a configuration store or language registry of your own.

## useTypographyStylesheet

```ts
import { createTypography } from "@ethiopic/typography";
import { useTypographyStylesheet } from "@ethiopic/vue";
import { ref } from "vue";

const preset = ref("general-web");
useTypographyStylesheet(() => createTypography({ preset: preset.value }));
```

It adds the stylesheet for as long as the component or effect scope lives, and replaces it when the typography or the options change. Both can be values, refs or getters. The options are those of `typography.toStylesheet()` (`scope`, `layer`, `prefix`, `elements`), plus `root` (a shadow root) and `nonce`.

The stylesheet is a constructed stylesheet, which a Content Security Policy doesn't restrict. Where constructed stylesheets aren't supported (Safari before 16.4, Firefox before 101), it falls back to a `<style>` element, which needs `nonce` under a strict policy.

## Server rendering

The composables and the directive can run on the server. They return the settings and attach nothing, and `useTypographyStylesheet` does nothing there. To have the typography in the server-rendered HTML, render `typography.toStylesheet()` into a `<style>` element, for example with Nuxt's `useHead`. See the [framework guide](../../docs/frameworks.md#nuxt).

## Errors

- `useEthiopicKeyboard` throws `EthiopicError` with code `INVALID_VALUE` when no layout is given or configured, and with code `UNKNOWN_ID` for an unknown layout id. It throws `ValidationError` for an `enabled` or `convertPaste` that isn't a boolean.
- The setters throw the same errors where you call them, and change nothing. Errors from refs or getters that change later go to Vue's `app.config.errorHandler`.

## Browser support

Chrome and Edge 85, Firefox 87, Safari 14 ([browser support table](../../docs/browser-support.md)), as for live typing in [`@ethiopic/keyboard`](../keyboard/README.md#browser-support). The composables and the directive were tested with Vue 3.5 in jsdom: attaching, cleanup, reactive options, `v-model` and server rendering.

## License

[MIT](LICENSE)
