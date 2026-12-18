import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";
import { defaultClientConditions, defineConfig } from "vite";

/**
 * SRS §15.4: the toolkit must work under a strict Content Security Policy, with no unsafe HTML.
 * The production build ships this policy, so `vite preview` and the Playwright tests run under
 * it. Trusted Types make any HTML-string sink (innerHTML and the like) throw at runtime.
 * Dev mode can't use it: Vite injects inline styles for hot reloading.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join("; ");

function contentSecurityPolicy(): Plugin {
  return {
    name: "ethiopic:content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig({
  // The documentation site serves the playground under a path: PLAYGROUND_BASE=/repo/playground/.
  base: process.env.PLAYGROUND_BASE ?? "/",
  plugins: [contentSecurityPolicy()],
  // Use the workspace packages' TypeScript sources: no package build needed for dev.
  resolve: { conditions: ["@ethiopic/source", ...defaultClientConditions] },
  build: {
    target: "es2022",
    // Never inline fonts as data: URLs. They would be blocked by font-src 'self', and fonts
    // are cached better as files.
    assetsInlineLimit: 0,
    // Five pages: fonts, typography, keyboard, Unicode and API.
    rolldownOptions: {
      input: {
        fonts: fileURLToPath(new URL("index.html", import.meta.url)),
        typography: fileURLToPath(new URL("typography.html", import.meta.url)),
        keyboard: fileURLToPath(new URL("keyboard.html", import.meta.url)),
        unicode: fileURLToPath(new URL("unicode.html", import.meta.url)),
        api: fileURLToPath(new URL("api.html", import.meta.url)),
      },
    },
  },
  preview: { port: 4173, strictPort: true },
});
