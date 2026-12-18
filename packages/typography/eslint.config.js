import { base } from "@ethiopic/eslint-config";
import { defineConfig } from "eslint/config";

// Typography generates CSS as text and runs anywhere (servers, build tools, browsers), so the
// browser globals are off limits outside src/dom, the @ethiopic/typography/dom entry, which
// receives its document as an argument or from globalThis.
const browserOnly = ["window", "document", "navigator", "location", "self"].map((name) => ({
  name,
  message: "Browser-only: put this in src/dom (the @ethiopic/typography/dom entry).",
}));

export default defineConfig([
  base,
  {
    files: ["src/**/*.ts"],
    ignores: ["src/dom/**"],
    rules: { "no-restricted-globals": ["error", ...browserOnly] },
  },
]);
