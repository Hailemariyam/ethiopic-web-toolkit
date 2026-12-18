# @ethiopic/web-components

Custom elements for Ethiopic text. They work in any page and with any framework, or with none. Part of the [Ethiopic Web Toolkit](../../README.md).

- **`<ethiopic-keyboard>`** adds live Ethiopic typing to the text field inside it. Your field keeps its own markup, styles, label and form. It uses the [`@ethiopic/keyboard`](../keyboard/README.md) engine, so the caret, the selection, undo and input methods keep working.
- **Configured with attributes.** It reports changes with a DOM event.
- **Defined on request.** Importing the package defines nothing and touches no browser API, so server-rendered pages can import it.
- **Light DOM, no styles.** There is no shadow root, so your CSS and your form handling apply to the field as before.

```sh
pnpm add @ethiopic/web-components
```

## Quick start

```html
<ethiopic-keyboard layout="amharic-mnemonic">
  <label for="message">Message</label>
  <textarea id="message" name="message" lang="am"></textarea>
</ethiopic-keyboard>

<script type="module">
  import { defineEthiopicElements } from "@ethiopic/web-components";

  defineEthiopicElements();
</script>
```

Typing `selam` in the textarea gives ሰላም. Give the field a `lang` attribute, so that browsers, screen readers and the typography stylesheet know the text is Amharic.

`defineEthiopicElements()` can run before or after the elements are in the page. Calling it again does nothing, and where custom elements don't exist (server rendering) it does nothing either. To use another tag name, pass `defineEthiopicElements({ keyboard: "my-keyboard" })`.

## `<ethiopic-keyboard>`

The element types in the first text field inside it: a `<textarea>`, an `<input>` of type text, search, url, tel or password (or no type), or a contenteditable element. It watches its content, so a field added later, by the parser or by a framework, gets the keyboard, and a field that is replaced loses it.

| Attribute       | Property       | Meaning                                                                                                                   |
| --------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `layout`        | `layout`       | Layout id. Without it, the global `keyboard.layout` setting applies, which must then be set.                              |
| `enabled`       | `enabled`      | `enabled="false"` switches conversion off. Without the attribute, the global `keyboard.enabled` setting (`true`) applies. |
| `convert-paste` | `convertPaste` | Present: pasted text is converted too                                                                                     |
|                 | `controller`   | The [keyboard controller](../keyboard/README.md#live-typing), or `null` while there is no field                           |

Setting a property sets its attribute. Changes made through `controller` are reflected in the attributes. A layout object that isn't registered has no id to reflect, so it isn't. The properties always give the current settings.

After any setting changes, the element dispatches a bubbling `ethiopic-keyboard-change` event (also exported as `KEYBOARD_CHANGE_EVENT`). Its `detail` holds `{ layout, enabled, convertPaste }`:

```js
const element = document.querySelector("ethiopic-keyboard");
const toggle = document.querySelector("#typing");

toggle.addEventListener("click", () => {
  element.enabled = !element.enabled;
});
element.addEventListener("ethiopic-keyboard-change", (event) => {
  toggle.setAttribute("aria-pressed", String(event.detail.enabled));
});
```

When the element leaves the page, its keyboard is removed with all its event listeners. When it comes back, the keyboard is attached again with the current attributes.

**Custom layouts** are registered in the shared layout registry, then used by id:

```js
import { createRuleLayout, getKeyboardLayouts } from "@ethiopic/keyboard";

getKeyboardLayouts().register(createRuleLayout(myDefinition));
// <ethiopic-keyboard layout="my-layout">
```

**Errors.** An unknown layout id, or no layout at all, throws an `EthiopicError` when the keyboard is attached or the attribute changes. The browser reports it in the console, as it does for any custom element. The `layout` property setter sets the attribute, so the error is reported the same way.

**Layout.** Like any unknown element, `<ethiopic-keyboard>` is inline by default. Style it as you need, for example `ethiopic-keyboard { display: block; }`.

## With frameworks

- **React 19** passes attributes and properties to custom elements. `<ethiopic-keyboard layout="amharic-mnemonic">` works as written. With React, the [`@ethiopic/react`](../react/README.md) hooks are the more natural fit.
- **Vue**: tell the compiler the tag is a custom element. In Vite: `vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("ethiopic-") } } })`. Then `@ethiopic-keyboard-change` listens to the event. [`@ethiopic/vue`](../vue/README.md) offers composables and a directive instead.
- **TypeScript**: importing the package adds `ethiopic-keyboard` to `HTMLElementTagNameMap` and the event to `HTMLElementEventMap`. `document.querySelector("ethiopic-keyboard")` is then typed.

## API

- `defineEthiopicElements(options?)`: defines the elements. The options are `keyboard` (the tag name) and `registry` (a `CustomElementRegistry`). It throws `EthiopicError` (`INVALID_VALUE`) when another script already defined the tag name.
- `createEthiopicKeyboardElement(base?)`: returns a new element class, for defining it yourself.
- `KEYBOARD_CHANGE_EVENT`: the event name.
- `KEYBOARD_TARGET_SELECTOR`: the selector that finds the field.

## Browser support

Chrome and Edge 85, Firefox 87, Safari 14 ([browser support table](../../docs/browser-support.md)), as for live typing in [`@ethiopic/keyboard`](../keyboard/README.md#browser-support). The element was tested in jsdom: attributes, properties, events, fields added and replaced, leaving and re-entering the page, and importing during server rendering.

## License

[MIT](LICENSE)
