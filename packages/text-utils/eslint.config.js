import { base } from "@ethiopic/eslint-config";
import { defineConfig } from "eslint/config";

// Text utilities run anywhere JavaScript does (servers, workers, build tools), so the browser
// globals are off limits throughout the package.
const browserOnly = ["window", "document", "navigator", "location", "self"].map((name) => ({
  name,
  message: "@ethiopic/text-utils must not depend on a browser.",
}));

export default defineConfig([
  base,
  { files: ["src/**/*.ts"], rules: { "no-restricted-globals": ["error", ...browserOnly] } },
]);
