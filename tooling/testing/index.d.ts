import type { ViteUserConfig } from "vitest/config";

/** SRS §22: at least 90% test coverage for core logic. */
export declare const COVERAGE_THRESHOLDS: {
  readonly lines: number;
  readonly functions: number;
  readonly branches: number;
  readonly statements: number;
};

/** Shared Vitest configuration: source conditions, Node environment, coverage thresholds. */
export declare function ethiopicVitestConfig(options?: {
  environment?: "node" | "jsdom";
}): ViteUserConfig;
