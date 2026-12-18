#!/usr/bin/env node
// Measures the catalog's font files and writes src/catalog/measurements.generated.ts.
//
//   pnpm --filter @ethiopic/fonts measure          download (cached), verify, measure, write
//   pnpm --filter @ethiopic/fonts measure:check    measure and fail if the generated file differs
//
// Every original font file is downloaded from the google/fonts repository at the commit
// pinned in scripts/data/sources.json. The Fontsource WOFF2 subsets the catalog lists are
// downloaded from an npm mirror at the package version the catalog records. Each file is
// checked against its SHA-256 in sources.json and read with this package's own inspector
// (built to dist/ first). Language support uses the exemplar characters in
// scripts/data/exemplars.json. To add or update a font, edit sources.json and run `measure`.

import { createHash } from "node:crypto";
import { brotliDecompressSync, inflateSync } from "node:zlib";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const packageDir = join(here, "..");
const outputPath = join(packageDir, "src/catalog/measurements.generated.ts");
const cacheDir = join(packageDir, ".cache/fonts");
const checkOnly = process.argv.includes("--check");

const sources = JSON.parse(readFileSync(join(here, "data/sources.json"), "utf8"));
const exemplars = JSON.parse(readFileSync(join(here, "data/exemplars.json"), "utf8"));
const load = (path) => import(pathToFileURL(join(packageDir, path)).href);
const { inspectFont } = await load("dist/inspect/index.js");
const {
  measureEthiopicCoverage,
  parseExemplarCharacters,
  missingCharacters,
  intersectRanges,
  subtractRanges,
} = await load("dist/coverage.js");
const { CURATED_FAMILIES } = await load("dist/catalog/families.js");
const { mergeRanges } = await load("dist/inspect/tables.js");
const { ETHIOPIC_RANGES } = await import("@ethiopic/core");
const decompressors = {
  inflate: (data, size) => inflateSync(data, { maxOutputLength: size }),
  brotliDecompress: (data, size) => brotliDecompressSync(data, { maxOutputLength: size }),
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const formatOf = (name) => (name.endsWith(".otf") ? "opentype" : "truetype");
const countCodePoints = (ranges) => ranges.reduce((sum, r) => sum + r.end - r.start + 1, 0);

async function fetchFile(url, path) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  return bytes;
}

async function verifiedFile(url, cachePath, expected, label) {
  const bytes = existsSync(cachePath) ? readFileSync(cachePath) : await fetchFile(url, cachePath);
  const digest = sha256(bytes);
  if (digest !== expected) {
    throw new Error(`${label}: SHA-256 is ${digest}, sources.json expects ${expected}.`);
  }
  return bytes;
}

/** Compares a family's Fontsource subsets with the measured original files. */
async function measureFontsource(family, curated, originalFiles, originalCommon) {
  const fontsource = curated.distribution.fontsource;
  if (!fontsource) return undefined;
  const hashes = family.fontsource ?? {};
  const listed = fontsource.files.map((file) => file.path);
  const unexpected = Object.keys(hashes).filter((path) => !listed.includes(path));
  if (unexpected.length > 0)
    throw new Error(`${family.id}: sources.json hashes unlisted files ${unexpected}`);

  const files = [];
  const byStyle = new Map();
  let metadataIntact = true;
  for (const file of fontsource.files) {
    const expected = hashes[file.path];
    if (!expected) throw new Error(`${family.id}: sources.json has no SHA-256 for ${file.path}.`);
    const url = `${sources.fontsourceMirror}/${fontsource.package}@${fontsource.version}/${file.path}`;
    const cachePath = join(
      cacheDir,
      "fontsource",
      `${fontsource.package}@${fontsource.version}`,
      file.path,
    );
    const bytes = await verifiedFile(url, cachePath, expected, file.path);
    const info = inspectFont(bytes, decompressors);
    const original = originalFiles.find((entry) => entry.style === file.style);
    metadataIntact &&=
      original !== undefined &&
      info.familyName === original.familyName &&
      info.names.version === original.version &&
      info.names.copyright === original.copyright &&
      info.names.licenseUrl === original.licenseUrl;
    byStyle.set(file.style, [...(byStyle.get(file.style) ?? []), ...info.codePoints]);
    files.push({ path: file.path, sha256: expected, bytes: bytes.byteLength });
    console.error(`measured ${fontsource.package}/${file.path}`);
  }
  // Within a style the subsets add up; across styles a character counts only if all have it.
  const subsets = intersectRanges([...byStyle.values()].map(mergeRanges));
  const dropped = subtractRanges(originalCommon, subsets);
  const droppedEthiopic = countCodePoints(intersectRanges([dropped, ETHIOPIC_RANGES]));
  return {
    files,
    ethiopicCovered: measureEthiopicCoverage(subsets).covered,
    droppedEthiopic,
    droppedOther: countCodePoints(dropped) - droppedEthiopic,
    metadataIntact,
  };
}

const languageCodes = Object.keys(exemplars.languages);
const exemplarRanges = Object.fromEntries(
  languageCodes.map((code) => [code, parseExemplarCharacters(exemplars.languages[code].base)]),
);

const measurements = {};
for (const family of sources.families) {
  const files = [];
  const codePointSets = [];
  for (const file of family.files) {
    const url = `${sources.repository.replace("github.com", "raw.githubusercontent.com")}/${family.commit}/${family.directory}/${encodeURIComponent(file.name)}`;
    const cachePath = join(cacheDir, family.commit, file.name);
    const bytes = await verifiedFile(url, cachePath, file.sha256, file.name);
    const digest = file.sha256;
    const info = inspectFont(bytes);
    codePointSets.push(info.codePoints);
    files.push({
      name: file.name,
      url,
      sha256: digest,
      bytes: bytes.byteLength,
      format: formatOf(file.name),
      version: info.names.version ?? "",
      style: info.italic ? "italic" : "normal",
      weightClass: info.weightClass ?? 400,
      axes: info.axes.map(({ tag, min, default: def, max }) => ({ tag, min, default: def, max })),
      familyName: info.familyName ?? "",
      monospace: info.monospace,
      codePointCount: countCodePoints(info.codePoints),
      copyright: info.names.copyright ?? "",
      licenseUrl: info.names.licenseUrl ?? "",
    });
    console.error(`measured ${file.name}`);
  }
  // A character counts only if every style of the family has it.
  const common = intersectRanges(codePointSets);
  const gaps = Object.fromEntries(
    languageCodes.map((code) => [
      code,
      countCodePoints(missingCharacters(common, exemplarRanges[code])),
    ]),
  );
  const curated = CURATED_FAMILIES.find((entry) => entry.id === family.id);
  if (!curated) throw new Error(`sources.json lists ${family.id}, which the catalog doesn't.`);
  const fontsource = await measureFontsource(family, curated, files, common);
  measurements[family.id] = {
    files,
    coverage: measureEthiopicCoverage(common),
    languages: languageCodes.filter((code) => gaps[code] === 0),
    languageGaps: gaps,
    basicLatin: countCodePoints(intersectRanges([common, [{ start: 0x20, end: 0x7e }]])) === 95,
    ...(fontsource ? { fontsource } : {}),
  };
}

const output = `// Generated by scripts/measure-fonts.mjs. Do not edit: run \`pnpm --filter @ethiopic/fonts measure\`.
// Font files: ${sources.repository} at the commits in scripts/data/sources.json, and the
// Fontsource packages at the versions in src/catalog/families.ts, via ${sources.fontsourceMirror}.
// Language exemplars: ${exemplars.repository} at ${exemplars.commit}.

import type { EthiopicCoverage, FontsourceMeasurement, MeasuredFontFile } from "../types.js";

export interface FileMeasurement extends MeasuredFontFile {
  /** Copyright notice in the file (name ID 0), to check the catalog's licence data against. */
  readonly copyright: string;
  /** Licence URL in the file (name ID 14). */
  readonly licenseUrl: string;
}

export interface FamilyMeasurement {
  readonly files: readonly FileMeasurement[];
  readonly coverage: EthiopicCoverage;
  readonly languages: readonly string[];
  /** Base exemplar characters missing per measured language (0 = supported). */
  readonly languageGaps: Readonly<Record<string, number>>;
  readonly basicLatin: boolean;
  readonly fontsource?: FontsourceMeasurement & {
    readonly files: readonly { readonly path: string; readonly sha256: string; readonly bytes: number }[];
  };
}

/** Languages whose support could be measured: those with exemplar data. */
export const MEASURED_LANGUAGES: readonly string[] = ${JSON.stringify(languageCodes)};

export const MEASUREMENTS: Readonly<Record<string, FamilyMeasurement>> = ${JSON.stringify(measurements, null, 2)};
`;

if (checkOnly) {
  const current = existsSync(outputPath) ? readFileSync(outputPath, "utf8") : "";
  if (current !== output) {
    console.error(
      "measurements.generated.ts is out of date: run `pnpm --filter @ethiopic/fonts measure`.",
    );
    process.exit(1);
  }
  console.log("Font measurements are up to date.");
} else {
  writeFileSync(outputPath, output);
  console.log(
    `Wrote ${outputPath.slice(packageDir.length + 1)} (${sources.families.length} families).`,
  );
}
