import { defineConfig, devices } from "@playwright/test";

// `pnpm verify:keyman`: compares the Amharic mnemonic layout with its reference implementation.
// No web server: the test serves the reference files itself, and blocks every other request.
export default defineConfig({
  testDir: "reference",
  reporter: process.env.CI ? "github" : "list",
  timeout: 15 * 60_000,
  use: { ...devices["Desktop Chrome"], ...(process.env.CI ? {} : { channel: "chrome" }) },
});
