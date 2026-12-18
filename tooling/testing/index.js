import { defaultClientConditions, defaultServerConditions } from "vite";

/**
 * Packages are consumed from source during tests through the `@ethiopic/source`
 * export condition, so tests never depend on a stale `dist/` build.
 */
const SOURCE_CONDITION = "@ethiopic/source";

/**
 * SRS §22: at least 90% test coverage for core logic. Packages with core logic keep
 * these thresholds; a package may only lower them with a comment saying why.
 */
export const COVERAGE_THRESHOLDS = { lines: 90, functions: 90, branches: 90, statements: 90 };

/**
 * Shared Vitest configuration.
 *
 * @param {{ environment?: "node" | "jsdom" }} [options]
 * @returns {import("vitest/config").ViteUserConfig}
 */
export function ethiopicVitestConfig(options = {}) {
  const environment = options.environment ?? "node";

  return {
    resolve: { conditions: [SOURCE_CONDITION, ...defaultClientConditions] },
    ssr: { resolve: { conditions: [SOURCE_CONDITION, ...defaultServerConditions] } },
    test: {
      environment,
      include: ["src/**/*.test.ts"],
      restoreMocks: true,
      unstubGlobals: true,
      // `pnpm check` runs every suite at once; give busy machines headroom.
      testTimeout: 15_000,
      coverage: {
        provider: "v8",
        include: ["src/**/*.ts"],
        exclude: ["src/**/*.test.ts", "src/**/*.d.ts", "src/index.ts"],
        reporter: ["text", "html", "lcov"],
        thresholds: COVERAGE_THRESHOLDS,
      },
    },
  };
}
