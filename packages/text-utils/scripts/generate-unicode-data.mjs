#!/usr/bin/env node
// Writes src/unicode/data.generated.ts from the Unicode Character Database.
//
//   pnpm --filter @ethiopic/text-utils unicode          download (cached), verify, write
//   pnpm --filter @ethiopic/text-utils unicode:check    fail if the generated file differs
//
// Sources, pinned by SHA-256 so the output can only change when this script changes:
//   UnicodeData.txt  character names, General_Category, Numeric_Value
//   NamesList.txt    the code charts' subheadings ("Syllables for Blin", "Punctuation", ...)
// To move to a new Unicode version, change UNICODE_VERSION and both hashes, run `unicode`, and
// review the diff together with the tests, which compare the result with the JavaScript engine's
// own Unicode tables and with @ethiopic/core.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UNICODE_VERSION = "17.0.0";
const SOURCES = {
  "UnicodeData.txt": "2e1efc1dcb59c575eedf5ccae60f95229f706ee6d031835247d843c11d96470c",
  "NamesList.txt": "0dcedcb47ab03d71bdd6864dd6224508c5722c9556786b1c65c8d7296cad3af4",
};

/** The five Ethiopic blocks (Blocks.txt), the scope of the generated data. */
const BLOCKS = [
  [0x1200, 0x137f],
  [0x1380, 0x139f],
  [0x2d80, 0x2ddf],
  [0xab00, 0xab2f],
  [0x1e7e0, 0x1e7ff],
];

const here = dirname(fileURLToPath(import.meta.url));
const packageDir = join(here, "..");
const outputPath = join(packageDir, "src/unicode/data.generated.ts");
const cacheDir = join(packageDir, ".cache/unicode", UNICODE_VERSION);
const checkOnly = process.argv.includes("--check");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const inBlocks = (codePoint) =>
  BLOCKS.some(([start, end]) => codePoint >= start && codePoint <= end);
const hex = (codePoint) => `0x${codePoint.toString(16)}`;

async function source(file) {
  const path = join(cacheDir, file);
  let bytes;
  if (existsSync(path)) {
    bytes = readFileSync(path);
  } else {
    const url = `https://www.unicode.org/Public/${UNICODE_VERSION}/ucd/${file}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
    bytes = Buffer.from(await response.arrayBuffer());
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(path, bytes);
  }
  const digest = sha256(bytes);
  if (digest !== SOURCES[file]) {
    throw new Error(`${file}: SHA-256 is ${digest}, expected ${SOURCES[file]}.`);
  }
  return bytes.toString("utf8");
}

// --- UnicodeData.txt: one line per code point; ranges ("<..., First>") don't occur here. ---
const characters = [];
for (const line of (await source("UnicodeData.txt")).split("\n")) {
  if (line === "") continue;
  const fields = line.split(";");
  const codePoint = Number.parseInt(fields[0], 16);
  if (!inBlocks(codePoint)) continue;
  const [, name, category] = fields;
  if (name.startsWith("<")) throw new Error(`Unexpected range entry: ${line}`);
  if (!name.startsWith("ETHIOPIC ")) throw new Error(`Unexpected name: ${line}`);
  const numeric = fields[8] === "" ? undefined : Number(fields[8]);
  characters.push({ codePoint, name, category, numeric });
}

// Names are stored without "ETHIOPIC SYLLABLE " (syllables) or with "!" for "ETHIOPIC " (the
// rest), which keeps the table to a few kilobytes. Every Lo character must be a syllable.
const encodedNames = characters.map(({ name, category }) => {
  const syllable = name.startsWith("ETHIOPIC SYLLABLE ");
  if (syllable !== (category === "Lo")) throw new Error(`Lo and SYLLABLE disagree: ${name}`);
  if (name.includes("|") || name.includes("!")) throw new Error(`Unexpected character: ${name}`);
  return syllable ? name.slice("ETHIOPIC SYLLABLE ".length) : `!${name.slice("ETHIOPIC ".length)}`;
});

// Assigned code points as ranges, to compare with @ethiopic/core's ETHIOPIC_RANGES in tests.
const ranges = [];
for (const { codePoint } of characters) {
  const last = ranges.at(-1);
  if (last && last[1] === codePoint - 1) last[1] = codePoint;
  else ranges.push([codePoint, codePoint]);
}

// General_Category as ranges of equal category.
const categories = [];
for (const { codePoint, category } of characters) {
  const last = categories.at(-1);
  if (last && last[1] === codePoint - 1 && last[2] === category) last[1] = codePoint;
  else categories.push([codePoint, codePoint, category]);
}
const nonLetterCategories = categories.filter(([, , category]) => category !== "Lo");

const numericValues = characters
  .filter(({ numeric }) => numeric !== undefined)
  .map(({ codePoint, numeric }) => [codePoint, numeric]);

// --- NamesList.txt: "@@ <start> <block> <end>" opens a block, "@ <subheading>" starts a group
// that applies from the next listed code point. ---
const groups = [];
let pendingGroup;
let inEthiopicBlock = false;
for (const line of (await source("NamesList.txt")).split("\n")) {
  if (line.startsWith("@@\t")) {
    inEthiopicBlock = inBlocks(Number.parseInt(line.split("\t")[1], 16));
    pendingGroup = undefined;
    continue;
  }
  if (!inEthiopicBlock) continue;
  if (line.startsWith("@\t")) {
    pendingGroup = line.split("\t").at(-1).trim();
  } else if (/^[0-9A-F]{4,6}\t/.test(line) && pendingGroup !== undefined) {
    groups.push([Number.parseInt(line.split("\t")[0], 16), pendingGroup]);
    pendingGroup = undefined;
  }
}
for (const [start] of BLOCKS) {
  const first = characters.find(({ codePoint }) => codePoint >= start);
  if (!groups.some(([codePoint]) => codePoint === first.codePoint)) {
    throw new Error(`Block ${hex(start)} doesn't start with a NamesList subheading.`);
  }
}

const list = (rows, format) => rows.map((row) => `  ${format(row)},`).join("\n");

const output = `// Generated by scripts/generate-unicode-data.mjs from the Unicode ${UNICODE_VERSION} Character
// Database (UnicodeData.txt, NamesList.txt). Do not edit: run \`pnpm --filter @ethiopic/text-utils unicode\`.
// Unicode data is © Unicode, Inc., used under the Unicode License v3 (https://www.unicode.org/license.txt).

/** Version of the Unicode Character Database this file was generated from. */
export const UCD_VERSION = "${UNICODE_VERSION}";

/** Assigned code points of the Ethiopic blocks, as [first, last] ranges. */
export const UCD_RANGES: readonly (readonly [number, number])[] = [
${list(ranges, ([start, end]) => `[${hex(start)}, ${hex(end)}]`)}
];

/**
 * Character names, one per assigned code point in code point order, separated by "|". A name
 * stands for "ETHIOPIC SYLLABLE " + name, or for "ETHIOPIC " + the rest when it starts with "!".
 */
export const UCD_NAMES =
${encodedNames
  .reduce((lines, name) => {
    const last = lines.at(-1);
    if (last !== undefined && last.length + name.length < 90) lines[lines.length - 1] += `|${name}`;
    else lines.push(name);
    return lines;
  }, [])
  .map((line, index, all) => `  "${line}${index < all.length - 1 ? "|" : ""}"`)
  .join(" +\n")};

/** General_Category of every assigned code point that isn't Lo (other letter), as ranges. */
export const UCD_CATEGORIES: readonly (readonly [number, number, string])[] = [
${list(nonLetterCategories, ([start, end, category]) => `[${hex(start)}, ${hex(end)}, "${category}"]`)}
];

/** Numeric_Value of the Ethiopic numerals. */
export const UCD_NUMERIC_VALUES: readonly (readonly [number, number])[] = [
${list(numericValues, ([codePoint, value]) => `[${hex(codePoint)}, ${value}]`)}
];

/** The code charts' subheadings (NamesList.txt), each with the first code point it covers. */
export const UCD_CHART_GROUPS: readonly (readonly [number, string])[] = [
${list(groups, ([codePoint, name]) => `[${hex(codePoint)}, ${JSON.stringify(name)}]`)}
];
`;

if (checkOnly) {
  const current = existsSync(outputPath) ? readFileSync(outputPath, "utf8") : "";
  if (current !== output) {
    console.error(
      "data.generated.ts is out of date: run `pnpm --filter @ethiopic/text-utils unicode`.",
    );
    process.exit(1);
  }
  console.log(`Unicode ${UNICODE_VERSION} data is up to date (${characters.length} code points).`);
} else {
  writeFileSync(outputPath, output);
  console.log(
    `Wrote src/unicode/data.generated.ts: ${characters.length} code points, ` +
      `${groups.length} chart groups, Unicode ${UNICODE_VERSION}.`,
  );
}
