import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// The toolkit needs no 'unsafe-inline' or 'unsafe-eval'. The production build ships a strict
// policy to show it; the development server can't, because it injects inline styles.
// Templates are compiled at build time: Vue's runtime template compiler would need 'unsafe-eval'.
const policy =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  plugins: [
    vue(),
    {
      name: "content-security-policy",
      apply: "build",
      transformIndexHtml: () => [
        {
          tag: "meta",
          attrs: { "http-equiv": "Content-Security-Policy", content: policy },
          injectTo: "head-prepend",
        },
      ],
    },
  ],
});
