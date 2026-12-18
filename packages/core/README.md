# @ethiopic/core

The framework-independent foundation of the [Ethiopic Web Toolkit](../../README.md): Ethiopic Unicode data, language definitions, the keyboard layout registry, configuration, events and shared types.

- No runtime dependencies. It doesn't use the DOM or any UI framework, so it runs in browsers, Node.js, workers and server-side rendering.
- ESM, tree-shakeable (`"sideEffects": false`), and loadable with `require()` on Node.js 22.12 or later. In browsers it needs Chrome and Edge 85, Firefox 79 or Safari 14 ([browser support](../../docs/browser-support.md)).
- Strict TypeScript types for every public API.

```sh
pnpm add @ethiopic/core
```

## Unicode data

Tables for the five Ethiopic blocks and the 523 assigned Ethiopic code points, taken from Unicode 17.0. The test suite checks them against the JavaScript engine's own Unicode data.

```ts
import {
  ETHIOPIC_BLOCKS,
  formatCodePoint,
  getEthiopicBlock,
  isEthiopicCodePoint,
  toCodePoints,
} from "@ethiopic/core";

isEthiopicCodePoint(0x1362); // true: ። (Ethiopic full stop)
isEthiopicCodePoint(0x1249); // false: unassigned, inside the Ethiopic block
getEthiopicBlock(0x2d80)?.name; // "Ethiopic Extended"
toCodePoints("ሰላም").map(formatCodePoint); // ["U+1230", "U+120B", "U+121D"]
```

`toCodePoints` and `codePointLength` count characters outside the Basic Multilingual Plane (Ethiopic Extended-B, U+1E7E0–U+1E7FF) once, where `String.length` counts them twice.

## Languages

Built-in definitions for Amharic, Tigrinya, Ge'ez, Tigre, Blin and Oromo. Names and default scripts come from CLDR. `tag` is the `lang` attribute to use for Ethiopic-script text. Oromo is written in Latin script by default, so its Ethiopic tag is `om-Ethi`.

```ts
import { getLanguageRegistry } from "@ethiopic/core";

const languages = getLanguageRegistry();
languages.get("am"); // { id: "am", name: "Amharic", nativeName: "አማርኛ", tag: "am", defaultScript: "Ethi" }
languages.get("om")?.tag; // "om-Ethi"

languages.register({ id: "sgw", name: "Sebat Bet Gurage", tag: "sgw", defaultScript: "Ethi" });
```

## Keyboard layouts

`KeyboardLayout` is the contract every keyboard layout implements. A layout is a pure function from a keystroke and its context (the text before the caret and the layout's own state) to an edit. It has no DOM access, so the same layout serves live input, programmatic conversion and tests. `@ethiopic/keyboard` applies the edits to text fields, and builds layouts from rules with `createRuleLayout`, which is usually easier than writing `process` by hand.

```ts
import { createLayoutRegistry, INITIAL_KEYBOARD_STATE, type KeyboardLayout } from "@ethiopic/core";

const layout: KeyboardLayout = {
  id: "my-layout",
  name: "My layout",
  languages: ["am"],
  verification: { status: "unverified" },
  process(input, { before, state }) {
    if (input.key === "a" && before.endsWith("ስ")) {
      // Replace the ስ before the caret with ሳ.
      return { handled: true, deleteBefore: 1, insert: "ሳ", state: INITIAL_KEYBOARD_STATE };
    }
    if (input.key === "s") {
      return { handled: true, deleteBefore: 0, insert: "ስ", state: INITIAL_KEYBOARD_STATE };
    }
    // Not handled: the key types its own character.
    return { handled: false, state };
  },
};

const layouts = createLayoutRegistry();
layouts.register(layout); // validated: a malformed layout throws a ValidationError listing every problem
```

`before` holds up to `KEYBOARD_CONTEXT_LENGTH` (32) code points. `deleteBefore` counts code points, not UTF-16 units, and may not exceed `before`. Keep in `state` only what the text can't show (such as an invisible stop that keeps two keys apart): the text before the caret is the composition. The state starts as `INITIAL_KEYBOARD_STATE`, and returning it unchanged is fine. A layout that declares `verification.status: "verified"` must list its `references`.

## Configuration

Configuration stores are layered. A store resolves its defaults or its parent, plus its own overrides. It is validated on every change, deeply frozen, and observable.

```ts
import { configure, getGlobalConfig } from "@ethiopic/core";

configure({ language: "ti", keyboard: { layout: "my-layout" } }); // application-wide

const field = getGlobalConfig().derive({ keyboard: { enabled: false } }); // one text field
field.subscribe((value) => console.log(value.language));
field.get(); // { language: "ti", keyboard: { enabled: false, layout: "my-layout" } }
field.dispose();
```

Misspelled options are reported rather than ignored: `configure({ langauge: "am" })` throws a `ValidationError` with the issue `langauge: is not a known option`. Other packages build their own stores with `createConfigStore(defaults, { validate })`.

## Events and errors

- `createEmitter<Events>()` is the typed, synchronous emitter that registries and stores use. A throwing listener never breaks the code that emitted the event.
- Every deliberate error is an `EthiopicError` with a stable `code`: `INVALID_VALUE`, `DUPLICATE_ID` or `UNKNOWN_ID`. `ValidationError` adds `issues: { path, message }[]`.

## License

MIT
