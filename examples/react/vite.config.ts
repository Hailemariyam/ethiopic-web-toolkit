import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The toolkit needs no 'unsafe-inline' or 'unsafe-eval'. The production build ships a strict
// policy to show it; the development server can't, because it injects inline scripts and styles.
const policy =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  plugins: [
    react(),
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
