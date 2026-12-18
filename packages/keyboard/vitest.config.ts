import { ethiopicVitestConfig } from "@ethiopic/vitest-config";
import { defineConfig } from "vitest/config";

const config = ethiopicVitestConfig();
// Test helpers (fake text fields and events) are not part of the package.
config.test?.coverage?.exclude?.push("src/test-support/**");

export default defineConfig(config);
