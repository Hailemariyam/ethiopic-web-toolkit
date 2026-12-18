/** Integration code for the API page, written for the reader's framework and settings. */

export type Framework = "vanilla" | "element" | "react" | "next" | "vue" | "nuxt";
export type PackageManager = "pnpm" | "npm" | "yarn";

export interface IntegrationSettings {
  framework: Framework;
  packageManager: PackageManager;
  /** Keyboard layout id. */
  layout: string;
  /** Typography preset id. */
  preset: string;
  /** Language id, and the tag for `lang` attributes (`om` is written `om-Ethi`). */
  language: string;
  languageTag: string;
}

export interface SnippetFile {
  readonly name: string;
  readonly code: string;
  readonly note?: string;
}

export const FRAMEWORKS: readonly { id: Framework; label: string }[] = [
  { id: "vanilla", label: "Plain JavaScript" },
  { id: "element", label: "HTML (custom element)" },
  { id: "react", label: "React" },
  { id: "next", label: "Next.js" },
  { id: "vue", label: "Vue" },
  { id: "nuxt", label: "Nuxt" },
];

const PACKAGES: Record<Framework, readonly string[]> = {
  vanilla: ["@ethiopic/core", "@ethiopic/keyboard", "@ethiopic/typography"],
  element: ["@ethiopic/web-components", "@ethiopic/typography"],
  react: ["@ethiopic/react", "@ethiopic/typography"],
  next: ["@ethiopic/react", "@ethiopic/typography"],
  vue: ["@ethiopic/vue", "@ethiopic/typography"],
  nuxt: ["@ethiopic/vue", "@ethiopic/typography"],
};

export function installCommand(settings: IntegrationSettings): string {
  const command = { pnpm: "pnpm add", npm: "npm install", yarn: "yarn add" }[
    settings.packageManager
  ];
  return `${command} ${PACKAGES[settings.framework].join(" ")}`;
}

const quote = (text: string): string => JSON.stringify(text);

/** A build script that writes the typography stylesheet to a CSS file. */
function typographyScript(settings: IntegrationSettings, path: string): SnippetFile {
  return {
    name: "scripts/typography.mjs",
    code: `import { writeFile } from "node:fs/promises";
import { createTypography } from "@ethiopic/typography";

// Run before the build, for example from "prebuild" in package.json.
const typography = createTypography({ preset: ${quote(settings.preset)} });
await writeFile(${quote(path)}, typography.toStylesheet());`,
    note: "A CSS file is in the first paint and in server-rendered HTML, and needs nothing from a Content Security Policy.",
  };
}

export function integrationFiles(settings: IntegrationSettings): readonly SnippetFile[] {
  const { layout, preset, languageTag: lang } = settings;
  switch (settings.framework) {
    case "vanilla":
      return [
        {
          name: "index.html",
          code: `<label for="message">Message</label>
<textarea id="message" lang="${lang}"></textarea>
<button id="typing" type="button" aria-pressed="true">Ethiopic typing</button>
<script type="module" src="./main.js"></script>`,
        },
        {
          name: "main.js",
          code: `import { configure } from "@ethiopic/core";
import { attachKeyboard } from "@ethiopic/keyboard/dom";
import { createTypography } from "@ethiopic/typography";
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";

configure({ language: ${quote(settings.language)}, keyboard: { layout: ${quote(layout)} } });
adoptTypographyStylesheet(createTypography({ preset: ${quote(preset)} }));

const keyboard = attachKeyboard(document.querySelector("#message"));
const toggle = document.querySelector("#typing");
toggle.addEventListener("click", () => {
  toggle.setAttribute("aria-pressed", String(keyboard.toggle()));
});`,
          note: "Call keyboard.destroy() if the field is removed from the page.",
        },
      ];
    case "element":
      return [
        {
          name: "index.html",
          code: `<link rel="stylesheet" href="./typography.css" />

<ethiopic-keyboard layout="${layout}">
  <label for="message">Message</label>
  <textarea id="message" lang="${lang}"></textarea>
</ethiopic-keyboard>

<script type="module">
  import { defineEthiopicElements } from "@ethiopic/web-components";

  defineEthiopicElements();
</script>`,
          note: 'enabled="false" switches conversion off; the ethiopic-keyboard-change event reports changes.',
        },
        typographyScript(settings, "typography.css"),
      ];
    case "react":
      return [
        {
          name: "Message.tsx",
          code: `import { useEthiopicKeyboard, useTypographyStylesheet } from "@ethiopic/react";
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: ${quote(preset)} });

export function Message() {
  // Usually called once, in the root component.
  useTypographyStylesheet(typography);
  const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: ${quote(layout)} });
  return (
    <div lang="${lang}">
      <label htmlFor="message">Message</label>
      <textarea id="message" ref={ref} />
      <button type="button" aria-pressed={enabled} onClick={toggle}>
        Ethiopic typing
      </button>
    </div>
  );
}`,
        },
      ];
    case "next":
      return [
        {
          name: "app/message.tsx",
          code: `"use client";

import { useEthiopicKeyboard } from "@ethiopic/react";

export function Message() {
  const { ref, enabled, toggle } = useEthiopicKeyboard({ layout: ${quote(layout)} });
  return (
    <>
      <label htmlFor="message">Message</label>
      <textarea id="message" ref={ref} />
      <button type="button" aria-pressed={enabled} onClick={toggle}>
        Ethiopic typing
      </button>
    </>
  );
}`,
          note: "Hooks run in Client Components. During server rendering nothing is attached; the keyboard is attached after hydration.",
        },
        {
          name: "app/layout.tsx",
          code: `import "./typography.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="${lang}">
      <body>{children}</body>
    </html>
  );
}`,
        },
        typographyScript(settings, "app/typography.css"),
      ];
    case "vue":
      return [
        {
          name: "Message.vue",
          code: `<script setup lang="ts">
import { createTypography } from "@ethiopic/typography";
import { useEthiopicKeyboard, useTypographyStylesheet } from "@ethiopic/vue";

// Usually called once, in the root component.
useTypographyStylesheet(createTypography({ preset: ${quote(preset)} }));
const { target, enabled } = useEthiopicKeyboard({ layout: ${quote(layout)} });
</script>

<template>
  <div lang="${lang}">
    <label for="message">Message</label>
    <textarea id="message" ref="target"></textarea>
    <label><input v-model="enabled" type="checkbox" /> Ethiopic typing</label>
  </div>
</template>`,
        },
      ];
    case "nuxt":
      return [
        {
          name: "plugins/ethiopic.ts",
          code: `import { EthiopicPlugin } from "@ethiopic/vue";

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(EthiopicPlugin);
});`,
        },
        {
          name: "components/Message.vue",
          code: `<template>
  <label for="message">Message</label>
  <textarea id="message" v-ethiopic-keyboard="'${layout}'"></textarea>
</template>`,
          note: "useEthiopicKeyboard works too, when the component needs the settings.",
        },
        {
          name: "nuxt.config.ts",
          code: `export default defineNuxtConfig({
  css: ["~/assets/typography.css"],
  app: { head: { htmlAttrs: { lang: ${quote(lang)} } } },
});`,
        },
        typographyScript(settings, "assets/typography.css"),
      ];
  }
}

/** One short example per package, as in the package READMEs. */
export const PACKAGE_EXAMPLES: readonly SnippetFile[] = [
  {
    name: "@ethiopic/core",
    code: `import { getLanguageRegistry, isEthiopicCodePoint, toCodePoints } from "@ethiopic/core";

toCodePoints("ኢትዮጵያ").every(isEthiopicCodePoint); // true
getLanguageRegistry().get("ti")?.nativeName; // "ትግርኛ"`,
  },
  {
    name: "@ethiopic/keyboard",
    code: `import { convertText } from "@ethiopic/keyboard";
import { attachKeyboard } from "@ethiopic/keyboard/dom";

convertText("selam:: Tiena ysTlN", { layout: "amharic-mnemonic" }); // "ሰላም። ጤና ይስጥልኝ"
attachKeyboard(textarea, { layout: "amharic-mnemonic" }); // live typing`,
  },
  {
    name: "@ethiopic/fonts",
    code: `import { createFontStack, ETHIOPIC_SYSTEM_FALLBACKS, findFonts, FONT_FAMILIES } from "@ethiopic/fonts";

findFonts(FONT_FAMILIES, { category: "serif", language: "ti" }).map((font) => font.family);
// ["Noto Serif Ethiopic", "Abyssinica SIL"]
createFontStack(["Noto Serif Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "serif"]);`,
  },
  {
    name: "@ethiopic/typography",
    code: `import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: "government-documents" });
typography.config.ethiopic.lineHeight; // 1.9
typography.toStylesheet(); // CSS that picks the settings from each element's lang`,
  },
  {
    name: "@ethiopic/text-utils",
    code: `import { formatEthiopicNumber, isEthiopic, splitWords } from "@ethiopic/text-utils";

isEthiopic("ሰላም 2026!"); // true
formatEthiopicNumber(1984); // "፲፱፻፹፬"
splitWords("ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም."); // ["ሰላም", "ዓለም", "በ፲፱፻፹፬", "ዓ.ም."]`,
  },
];

/** Shows a value as code: strings quoted, bigints with `n`, objects as indented JSON. */
export function formatValue(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "bigint") return `${value}n`;
  return JSON.stringify(
    value,
    (_key, entry: unknown) => (typeof entry === "bigint" ? `${entry}n` : entry),
    2,
  );
}
