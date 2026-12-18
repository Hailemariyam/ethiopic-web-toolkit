import { base } from "@ethiopic/eslint-config";
import { defineConfig } from "eslint/config";

// Everything outside src/dom must run without a browser (catalog, CSS generation, inspection),
// so the browser globals are off limits there. The DOM entry point (@ethiopic/fonts/dom) may use them.
const browserOnly = ["window", "document", "navigator", "FontFace", "location", "self"].map(
  (name) => ({
    name,
    message: "Browser-only: put this in src/dom (the @ethiopic/fonts/dom entry).",
  }),
);

export default defineConfig([
  base,
  {
    files: ["src/**/*.ts"],
    ignores: ["src/dom/**"],
    rules: { "no-restricted-globals": ["error", ...browserOnly] },
  },
]);
