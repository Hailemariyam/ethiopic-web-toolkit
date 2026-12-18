import { ethiopicVitestConfig } from "@ethiopic/vitest-config";
import { defineConfig } from "vitest/config";

// Tests run in jsdom; server rendering tests switch to Node with a `@vitest-environment` comment.
const config = ethiopicVitestConfig({ environment: "jsdom" });
config.test?.coverage?.exclude?.push("src/test-support/**");

export default defineConfig(config);
