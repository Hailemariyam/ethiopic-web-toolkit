#!/usr/bin/env node
// Verifies built packages the way a consumer would see them. Run after `pnpm build`.
//
//  1. Every package is ESM ("type": "module"), declares "sideEffects" for tree shaking, and ships
//     a LICENSE file.
//  2. Every `exports` target exists, and the internal `@ethiopic/source` condition comes first.
//  3. Every built entry point loads with plain Node ESM `import` and with `require()` (Node 22.12+
//     loads ESM through require), which catches missing `.js` extensions and broken dependencies.
//  4. Built files never import TypeScript sources.
//  5. Framework-independent packages (SRS §6.1) depend on no UI framework.
//  6. Lightweight packages (SRS §14.4) have no third-party runtime dependencies.
//  7. Framework adapters take their framework as a peer dependency, never as a dependency, so
//     applications keep a single copy of React or Vue.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL("..", import.meta.url).pathname;
const packagesDir = join(root, "packages");
const SOURCE_CONDITION = "@ethiopic/source";

/** Packages whose core must work without React, Vue or any other UI framework. */
const FRAMEWORK_INDEPENDENT = new Set([
  "@ethiopic/core",
  "@ethiopic/keyboard",
  "@ethiopic/fonts",
  "@ethiopic/typography",
  "@ethiopic/text-utils",
  "@ethiopic/web-components",
]);
const FRAMEWORKS = /^(react|react-dom|vue|@vue\/.+|preact|svelte|solid-js|lit|@angular\/.+)$/;

/** Packages that may depend on other @ethiopic packages only. */
const ZERO_THIRD_PARTY_DEPENDENCIES = new Set([
  "@ethiopic/core",
  "@ethiopic/keyboard",
  "@ethiopic/text-utils",
  "@ethiopic/web-components",
]);

/** Framework adapters and the one framework each may name, as a peer dependency only. */
const ADAPTERS = new Map([
  ["@ethiopic/react", "react"],
  ["@ethiopic/vue", "vue"],
]);

const failures = [];
const fail = (pkg, message) => failures.push(`${pkg}: ${message}`);

function collectTargets(value, path = []) {
  if (typeof value === "string") return [{ path, target: value }];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, nested]) => collectTargets(nested, [...path, key]));
  }
  return [];
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

let checked = 0;
for (const name of readdirSync(packagesDir)) {
  const dir = join(packagesDir, name);
  const manifestPath = join(dir, "package.json");
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const pkg = manifest.name;
  checked++;

  // 1. Package basics.
  if (manifest.type !== "module") fail(pkg, 'package.json must set "type": "module"');
  if (!("sideEffects" in manifest)) fail(pkg, 'package.json must declare "sideEffects"');
  if (!existsSync(join(dir, "LICENSE"))) fail(pkg, "LICENSE file is missing");
  if (!manifest.files?.includes("LICENSE")) fail(pkg, '"files" must include LICENSE');
  // npm shows these, and publishing with provenance checks repository against the source.
  if (manifest.repository?.directory !== `packages/${name}`) {
    fail(pkg, `"repository" must name the repository, with "directory": "packages/${name}"`);
  }
  if (!manifest.homepage || !manifest.bugs)
    fail(pkg, 'package.json must set "homepage" and "bugs"');
  if (!manifest.exports) {
    fail(pkg, "package.json has no exports map");
    continue;
  }

  // 2. Exports targets.
  for (const [subpath, conditions] of Object.entries(manifest.exports)) {
    if (conditions && typeof conditions === "object") {
      const keys = Object.keys(conditions);
      if (keys.includes(SOURCE_CONDITION) && keys[0] !== SOURCE_CONDITION) {
        fail(pkg, `exports["${subpath}"]: "${SOURCE_CONDITION}" must be the first condition`);
      }
    }
    for (const { path, target } of collectTargets(conditions)) {
      if (!existsSync(join(dir, target))) {
        const where = path.map((key) => `["${key}"]`).join("");
        fail(pkg, `exports["${subpath}"]${where} → ${target} is missing (did the build run?)`);
      }
    }
  }

  // 3. Load every built JS entry point through import and require.
  const require = createRequire(join(dir, "package.json"));
  for (const [subpath, conditions] of Object.entries(manifest.exports)) {
    const target =
      typeof conditions === "object" && conditions !== null
        ? (conditions.default ?? conditions.import)
        : undefined;
    if (typeof target !== "string" || !target.endsWith(".js") || !existsSync(join(dir, target))) {
      continue;
    }
    try {
      await import(pathToFileURL(join(dir, target)).href);
    } catch (error) {
      fail(pkg, `importing exports["${subpath}"] failed: ${error.message.split("\n")[0]}`);
    }
    try {
      require(join(dir, target));
    } catch (error) {
      fail(pkg, `require() of exports["${subpath}"] failed: ${error.message.split("\n")[0]}`);
    }
  }

  // 4. No TypeScript sources referenced from built files.
  const distDir = join(dir, "dist");
  if (existsSync(distDir)) {
    for (const file of walk(distDir).filter((path) => path.endsWith(".js"))) {
      const text = readFileSync(file, "utf8");
      if (/from\s+["'][^"']+\.tsx?["']|import\(\s*["'][^"']+\.tsx?["']\s*\)/.test(text)) {
        fail(pkg, `${file.slice(dir.length + 1)} imports a TypeScript file`);
      }
    }
  }

  // 5 & 6. Dependency rules.
  const runtime = { ...manifest.dependencies, ...manifest.peerDependencies };
  if (FRAMEWORK_INDEPENDENT.has(pkg)) {
    for (const dependency of Object.keys(runtime)) {
      if (FRAMEWORKS.test(dependency)) {
        fail(pkg, `must stay framework independent, but depends on ${dependency}`);
      }
    }
  }
  if (ZERO_THIRD_PARTY_DEPENDENCIES.has(pkg)) {
    for (const dependency of Object.keys(runtime)) {
      if (!dependency.startsWith("@ethiopic/")) {
        fail(pkg, `must have no third-party runtime dependencies, but depends on ${dependency}`);
      }
    }
  }

  // 7. Framework adapters.
  const framework = ADAPTERS.get(pkg);
  if (framework !== undefined) {
    if (!manifest.peerDependencies?.[framework]) {
      fail(pkg, `must list ${framework} in peerDependencies`);
    }
    for (const dependency of Object.keys(manifest.dependencies ?? {})) {
      if (!dependency.startsWith("@ethiopic/")) {
        fail(pkg, `${dependency} must be a peer dependency, not a dependency`);
      }
    }
    for (const dependency of Object.keys(manifest.peerDependencies ?? {})) {
      if (dependency !== framework) fail(pkg, `unexpected peer dependency ${dependency}`);
    }
  }
}

if (failures.length > 0) {
  console.error(`Package verification failed:\n${failures.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`Verified ${checked} package${checked === 1 ? "" : "s"}.`);
