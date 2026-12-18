import { ethiopicVitestConfig } from "@ethiopic/vitest-config";
import { defineConfig } from "vitest/config";

// Node tests that check the font files the playground bundles. The browser behaviour is
// covered by the Playwright tests in e2e/.
export default defineConfig(ethiopicVitestConfig());
