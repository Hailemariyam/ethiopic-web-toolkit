import { base } from "@ethiopic/eslint-config";
import { defineConfig } from "eslint/config";

// Layouts, conversion and the rule engine must run without a browser (servers, workers, tests),
// so the browser globals are off limits outside src/dom, the @ethiopic/keyboard/dom entry.
const browserOnly = ["window", "document", "navigator", "location", "self"].map((name) => ({
  name,
  message: "Browser-only: put this in src/dom (the @ethiopic/keyboard/dom entry).",
}));

export default defineConfig([
  base,
  {
    files: ["src/**/*.ts"],
    ignores: ["src/dom/**"],
    rules: { "no-restricted-globals": ["error", ...browserOnly] },
  },
]);
