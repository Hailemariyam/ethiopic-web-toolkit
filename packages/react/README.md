# @ethiopic/react

React hooks for Ethiopic text. Part of the [Ethiopic Web Toolkit](../../README.md).

- **Live Ethiopic typing in your own fields.** `useEthiopicKeyboard` returns a ref for any `<input>`, `<textarea>` or contenteditable element. It uses the [`@ethiopic/keyboard`](../keyboard/README.md) engine, so the caret, the selection, undo, input methods and `onChange` keep working.
- **Hooks only.** There are no components and no styles. You keep your own markup, design system and form library.
- **Shared language state.** `useEthiopicLanguage` keeps every component in step with the configured language and gives you the right `lang` tag.
- **Typography.** `useTypographyStylesheet` adds an [`@ethiopic/typography`](../typography/README.md) stylesheet while a component is mounted. It works under a strict Content Security Policy.
- **Safe on the server.** Nothing touches the DOM during server rendering. Effects clean up after themselves, including in Strict Mode.

```sh
pnpm add @ethiopic/react
```

React 18 or later is a peer dependency. The [framework guide](../../docs/frameworks.md) covers Next.js and Vite.

## Quick start

```tsx
import { useEthiopicKeyboard } from "@ethiopic/react";

export function Message() {
  const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
  return (
    <>
      <label htmlFor="message">Message</label>
      <textarea id="message" ref={ref} lang="am" />
      <button type="button" aria-pressed={enabled} onClick={toggle}>
        Ethiopic typing
      </button>
    </>
  );
}
```

Typing `selam` gives ሰላም. Give the field a `lang` attribute, so that browsers, screen readers and the typography stylesheet know the text is Amharic.

## useEthiopicKeyboard

```ts
const keyboard = useEthiopicKeyboard(options?);
```

| Option         | Default                                        | Meaning                                                    |
| -------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| `layout`       | The global `keyboard.layout` setting           | Layout id, or a layout object. One of the two is required. |
| `enabled`      | The global `keyboard.enabled` setting (`true`) | Whether typing is converted                                |
| `convertPaste` | `false`                                        | Whether pasted text is converted too                       |
| `registry`     | The shared registry with the built-in layouts  | Where layout ids are looked up                             |

When an option's value changes between renders, the keyboard follows it. Changes made with the setters stand until the option changes again. A layout object is compared by identity, so create it outside the component (or with `useMemo`).

| Returns                      | Meaning                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| `ref`                        | Callback ref for the element to type in                                                          |
| `layout`                     | The current layout object (`layout.id`, `layout.name`)                                           |
| `enabled`, `convertPaste`    | The current settings                                                                             |
| `setLayout(idOrLayout)`      | Switches layout. Throws `EthiopicError` (`UNKNOWN_ID`) for an unknown id                         |
| `setEnabled(on)`, `toggle()` | Switches conversion on or off                                                                    |
| `setConvertPaste(on)`        | Switches paste conversion                                                                        |
| `controller`                 | The [keyboard controller](../keyboard/README.md#live-typing), or `null` until the element mounts |

The keyboard is attached after the element mounts and removed, with all its event listeners, when the element unmounts or the hook's component does. Settings changed while there is no element apply when it comes back. Changes made through `controller` show up in the returned state.

A layout picker:

```tsx
import { getKeyboardLayouts } from "@ethiopic/keyboard";

function LayoutPicker({ keyboard }: { keyboard: ReturnType<typeof useEthiopicKeyboard> }) {
  return (
    <select value={keyboard.layout.id} onChange={(event) => keyboard.setLayout(event.target.value)}>
      {getKeyboardLayouts()
        .list()
        .map((layout) => (
          <option key={layout.id} value={layout.id}>
            {layout.name}
          </option>
        ))}
    </select>
  );
}
```

**Controlled fields work as usual.** A converted keystroke fires an ordinary `input` event, so `onChange` sees the converted text:

```tsx
const [text, setText] = useState("");
const { ref } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
return <input ref={ref} value={text} onChange={(event) => setText(event.target.value)} lang="am" />;
```

**Custom layouts** are registered once, outside components, and then used by id. See [custom layouts](../keyboard/README.md#custom-layouts).

## useEthiopicLanguage

```tsx
import { useEthiopicLanguage } from "@ethiopic/react";

function Article({ children }: { children: React.ReactNode }) {
  const { tag, definition, setLanguage } = useEthiopicLanguage();
  return (
    <article lang={tag}>
      <p>{definition?.name}</p>
      <button type="button" onClick={() => setLanguage("ti")}>
        ትግርኛ
      </button>
      {children}
    </article>
  );
}
```

It reads the `language` setting of the [core configuration](../core/README.md) and re-renders when it changes, from `setLanguage`, from `configure()` or from another component. It returns:

- `language`: the configured value, such as `am`;
- `definition`: the language from the registry (`id`, `name`, `nativeName`, `tag`), or `undefined` for a language the registry doesn't know;
- `tag`: the tag for `lang` attributes. For Oromo written in Ethiopic, that is `om-Ethi`, not `om`, so browsers and screen readers pick Ethiopic;
- `setLanguage(tag)`: throws `ValidationError` for a value that isn't a BCP 47 tag.

Pass `{ config, registry }` to use a configuration store or language registry of your own.

## useTypographyStylesheet

```tsx
import { createTypography } from "@ethiopic/typography";
import { useTypographyStylesheet } from "@ethiopic/react";

const typography = createTypography({ preset: "government-documents" });

export function App() {
  useTypographyStylesheet(typography);
  return <main lang="am">…</main>;
}
```

It adds the stylesheet while the component is mounted and replaces it when the typography or the options change. The options are those of `typography.toStylesheet()` (`scope`, `layer`, `prefix`, `elements`), plus `root` (a shadow root) and `nonce`. Create the typography outside the component or with `useMemo`, or the stylesheet is rebuilt on every render.

The stylesheet is a constructed stylesheet, which a Content Security Policy doesn't restrict. Where constructed stylesheets aren't supported (Safari before 16.4, Firefox before 101), it falls back to a `<style>` element, which needs `nonce` under a strict policy.

## Server rendering

All three hooks can run on the server. They return the settings and attach nothing, and `useTypographyStylesheet` does nothing there. To have the typography in the server-rendered HTML, render the stylesheet yourself:

```tsx
<style>{typography.toStylesheet()}</style>
```

In the Next.js App Router, components that call hooks are Client Components: start their file with `"use client"`. See the [framework guide](../../docs/frameworks.md#nextjs).

## Errors

- `useEthiopicKeyboard` throws `EthiopicError` with code `INVALID_VALUE` while rendering when no layout is given or configured, and with code `UNKNOWN_ID` for an unknown layout id. It throws `ValidationError` for an `enabled` or `convertPaste` that isn't a boolean. An error boundary catches these.
- The setters throw the same errors where you call them, and change nothing.

## Browser support

Chrome and Edge 85, Firefox 87, Safari 14 ([browser support table](../../docs/browser-support.md)), as for live typing in [`@ethiopic/keyboard`](../keyboard/README.md#browser-support). The hooks were tested with React 19 in jsdom: attaching, cleanup, Strict Mode, controlled fields, option changes and server rendering.

## License

[MIT](LICENSE)
