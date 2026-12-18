# @ethiopic/web-components

## 0.1.0

### Minor Changes

- First release of the framework adapters. `@ethiopic/react` offers `useEthiopicKeyboard` (live Ethiopic typing through a callback ref, with the settings as state), `useEthiopicLanguage` (the configured language, shared across components, with the tag for `lang` attributes) and `useTypographyStylesheet`. `@ethiopic/vue` offers the same as composables with reactive options and writable refs, plus the `v-ethiopic-keyboard` directive and `EthiopicPlugin`. `@ethiopic/web-components` offers `<ethiopic-keyboard>`, which adds live typing to the text field inside it, is configured with attributes and reports changes with an `ethiopic-keyboard-change` event; `defineEthiopicElements()` defines it on request, so importing the package during server rendering is safe. All three clean up their keyboards and listeners when elements or components go away, and render on the server without touching the DOM.
