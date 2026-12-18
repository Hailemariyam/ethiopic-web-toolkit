import { ethiopicVitestConfig } from "@ethiopic/vitest-config";
import { defineConfig } from "vitest/config";

const config = ethiopicVitestConfig();
// The CLDR reference evaluator and other test helpers are not part of the package.
config.test?.coverage?.exclude?.push("src/test-support/**");

export default defineConfig(config);
