# Getting started

::: info Not on npm yet
The packages will be published to npm under the `@ethiopic` scope. Until then, clone the [repository](https://github.com/Hailemariyam/ethiopic-web-toolkit), run `pnpm install && pnpm build`, and try the [examples](../frameworks/examples.md).
:::

Install only the packages you need. Each one brings the toolkit packages it depends on.

```sh
pnpm add @ethiopic/keyboard        # Ethiopic typing
pnpm add @ethiopic/typography      # typography settings and CSS
pnpm add @ethiopic/text-utils      # checking, normalizing and counting text
```

## Type Ethiopic in a field

With plain JavaScript:

```ts
import { attachKeyboard } from "@ethiopic/keyboard/dom";

const keyboard = attachKeyboard(document.querySelector("textarea")!, {
  layout: "amharic-mnemonic",
});
// Typing "selam" gives ሰላም. The caret, undo and input methods keep working.
keyboard.toggle(); // off, and on again
```

With no script per field, use the custom element from `@ethiopic/web-components`:

```html
<ethiopic-keyboard layout="amharic-mnemonic">
  <label for="name">ስም</label>
  <input id="name" lang="am" />
</ethiopic-keyboard>

<script type="module">
  import { defineEthiopicElements } from "@ethiopic/web-components";

  defineEthiopicElements();
</script>
```

React and Vue have hooks and composables: see [Frameworks](../frameworks/index.md). The [keyboard guide](../keyboard/index.md) explains how typing works and how to write layouts.

## Set typography for Ethiopic and Latin text

```ts
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: "government-documents" });
const css = typography.toStylesheet();
```

Write `css` to a file at build time, or apply it at run time with `adoptTypographyStylesheet` from `@ethiopic/typography/dom`. The stylesheet chooses the Ethiopic or Latin settings from each element's `lang` attribute, so mark Ethiopic text with `lang="am"`, `lang="ti"` and so on. The [typography guide](../typography/index.md) covers the presets and what browsers do with Ethiopic text.

## Check and count text

```ts
import {
  countGraphemes,
  formatEthiopicNumber,
  isEthiopic,
  normalizeEthiopic,
} from "@ethiopic/text-utils";

isEthiopic("ሰላም 2026!"); // true
normalizeEthiopic("ሰላም፡፡", { repairFullStops: true }); // "ሰላም።"
formatEthiopicNumber(1984); // "፲፱፻፹፬"
countGraphemes("ኢትዮጵያ"); // 5
```

See the [text utilities guide](../text-utils/index.md).

## Choose a font

```ts
import { createFontStack, ETHIOPIC_SYSTEM_FALLBACKS } from "@ethiopic/fonts";

createFontStack(["Noto Sans Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"]);
// '"Noto Sans Ethiopic", "Kefa III", "Kefa", "Ebrima", "Nyala", sans-serif'
```

The [font guide](../fonts/index.md) covers choosing, self-hosting and licensing Ethiopic fonts. The [playground](PLAYGROUND_URL) previews every font in the catalog.
