#!/usr/bin/env node
// Works out which browser versions each built entry point needs, from the code itself.
//
// It parses every file an entry point loads (following relative and @ethiopic/* imports through
// the built `dist` folders) with the TypeScript compiler, lists the JavaScript syntax and the
// built-in and DOM APIs it uses, and looks each one up in MDN's browser compatibility data
// (@mdn/browser-compat-data, pinned in package.json). The highest version per browser is the
// entry point's minimum. Features the code detects before using, with a fallback, are listed
// apart as enhancements and don't raise the minimum.
//
//   node scripts/browser-support.mjs            writes docs/browser-support.md
//   node scripts/browser-support.mjs --check    fails if that file is out of date (pnpm check)
//   node scripts/browser-support.mjs --verbose  also prints where each feature is used
//
// Run it after `pnpm build`.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";

const root = resolve(new URL("..", import.meta.url).pathname);
const require = createRequire(import.meta.url);
const bcd = require("@mdn/browser-compat-data");
const bcdVersion = bcd.__meta.version;
const output = join(root, "docs/browser-support.md");
const args = new Set(process.argv.slice(2));

const BROWSERS = [
  ["chrome", "Chrome"],
  ["edge", "Edge"],
  ["firefox", "Firefox"],
  ["safari", "Safari"],
  ["chrome_android", "Chrome Android"],
  ["safari_ios", "Safari iOS"],
];

const PACKAGES = [
  "core",
  "keyboard",
  "fonts",
  "typography",
  "text-utils",
  "react",
  "vue",
  "web-components",
];

/**
 * Features the code detects before using, falling back to something else. They don't raise the
 * minimum. Keyed by BCD path; the value says what the fallback is.
 */
const ENHANCEMENTS = {
  "api.Document.adoptedStyleSheets":
    "`adoptTypographyStylesheet` falls back to a `<style>` element (which needs `nonce` under a strict CSP)",
  "api.ShadowRoot.adoptedStyleSheets": "The same fallback, for shadow roots",
  "api.CSSStyleSheet.CSSStyleSheet": "The same fallback as for `adoptedStyleSheets`",
  "api.CSSStyleSheet.replaceSync": "The same fallback as for `adoptedStyleSheets`",
  "javascript.builtins.Intl.Segmenter":
    "`splitGraphemes` and the functions built on it fall back to a regular expression for grapheme clusters",
  "api.InputEvent.isComposing":
    "Compositions are also recognised by their input type (`insertCompositionText`) and by `compositionend`. Safari's support is marked partial for the late events after a composition (WebKit bugs 165004, 317127), which `attachKeyboard` handles",
  "api.Document.execCommand":
    "Live typing falls back to `setRangeText`, which works but leaves converted keystrokes out of the undo history",
};

// ---------------------------------------------------------------------------------------------
// Feature detection

/** Static members of built-in objects: `Object.hasOwn`. */
const STATIC_MEMBERS = {
  "Object.hasOwn": "javascript.builtins.Object.hasOwn",
  "Object.fromEntries": "javascript.builtins.Object.fromEntries",
  "Object.groupBy": "javascript.builtins.Object.groupBy",
  "Map.groupBy": "javascript.builtins.Map.groupBy",
  "Array.fromAsync": "javascript.builtins.Array.fromAsync",
  "Promise.allSettled": "javascript.builtins.Promise.allSettled",
  "Promise.any": "javascript.builtins.Promise.any",
  "Promise.withResolvers": "javascript.builtins.Promise.withResolvers",
  "Intl.Segmenter": "javascript.builtins.Intl.Segmenter",
  "Intl.ListFormat": "javascript.builtins.Intl.ListFormat",
  "Intl.DisplayNames": "javascript.builtins.Intl.DisplayNames",
  "Intl.Locale": "javascript.builtins.Intl.Locale",
  "Intl.supportedValuesOf": "javascript.builtins.Intl.supportedValuesOf",
  "String.fromCodePoint": "javascript.builtins.String.fromCodePoint",
  "Number.isSafeInteger": "javascript.builtins.Number.isSafeInteger",
};

/** Methods called by name, whatever they are called on. Checked by hand in --verbose output. */
const METHODS = {
  at: "javascript.builtins.Array.at",
  findLast: "javascript.builtins.Array.findLast",
  findLastIndex: "javascript.builtins.Array.findLastIndex",
  toSorted: "javascript.builtins.Array.toSorted",
  toReversed: "javascript.builtins.Array.toReversed",
  toSpliced: "javascript.builtins.Array.toSpliced",
  flat: "javascript.builtins.Array.flat",
  flatMap: "javascript.builtins.Array.flatMap",
  replaceAll: "javascript.builtins.String.replaceAll",
  matchAll: "javascript.builtins.String.matchAll",
  isWellFormed: "javascript.builtins.String.isWellFormed",
  toWellFormed: "javascript.builtins.String.toWellFormed",
  trimEnd: "javascript.builtins.String.trimEnd",
  trimStart: "javascript.builtins.String.trimStart",
  normalize: "javascript.builtins.String.normalize",
  codePointAt: "javascript.builtins.String.codePointAt",
  padStart: "javascript.builtins.String.padStart",
  padEnd: "javascript.builtins.String.padEnd",
  // DOM
  replaceSync: "api.CSSStyleSheet.replaceSync",
  setRangeText: "api.HTMLInputElement.setRangeText",
  execCommand: "api.Document.execCommand",
  toggleAttribute: "api.Element.toggleAttribute",
  replaceChildren: "api.Element.replaceChildren",
  attachShadow: "api.Element.attachShadow",
  getRootNode: "api.Node.getRootNode",
};

/** Global constructors and functions. */
const GLOBALS = {
  globalThis: "javascript.builtins.globalThis",
  structuredClone: "api.structuredClone",
  queueMicrotask: "api.queueMicrotask",
  WeakRef: "javascript.builtins.WeakRef",
  FinalizationRegistry: "javascript.builtins.FinalizationRegistry",
  BigInt: "javascript.builtins.BigInt",
  AggregateError: "javascript.builtins.AggregateError",
  MutationObserver: "api.MutationObserver",
  CustomEvent: "api.CustomEvent.CustomEvent",
  FontFace: "api.FontFace.FontFace",
  InputEvent: "api.InputEvent.InputEvent",
  HTMLElement: "api.HTMLElement",
  DecompressionStream: "api.DecompressionStream",
};

/** Properties read or written by name. */
const PROPERTIES = {
  adoptedStyleSheets: "api.Document.adoptedStyleSheets",
  inputType: "api.InputEvent.inputType",
  isComposing: "api.InputEvent.isComposing",
  customElements: "api.Window.customElements",
  fonts: "api.Document.fonts",
  nonce: "api.HTMLElement.nonce",
  isConnected: "api.Node.isConnected",
  clipboardData: "api.ClipboardEvent.clipboardData",
  queueMicrotask: "api.queueMicrotask",
};

/** Event names passed to addEventListener. */
const EVENTS = {
  beforeinput: "api.Element.beforeinput_event",
  compositionend: "api.Element.compositionend_event",
  compositionstart: "api.Element.compositionstart_event",
  paste: "api.Element.paste_event",
};

/** A table entry, ignoring inherited properties such as `toString`. */
const own = (table, key) => (Object.hasOwn(table, key) ? table[key] : undefined);

function regexFeatures(pattern, flags) {
  const found = [];
  if (/\(\?<[=!]/.test(pattern)) found.push("javascript.regular_expressions.lookbehind_assertion");
  if (/\(\?<[A-Za-z_$]/.test(pattern))
    found.push("javascript.regular_expressions.named_capturing_group");
  if (/\\[pP]\{/.test(pattern))
    found.push("javascript.regular_expressions.unicode_character_class_escape");
  if (flags.includes("s")) found.push("javascript.builtins.RegExp.dotAll");
  if (flags.includes("d")) found.push("javascript.builtins.RegExp.hasIndices");
  if (flags.includes("v")) found.push("javascript.builtins.RegExp.unicodeSets");
  if (flags.includes("u")) found.push("javascript.builtins.RegExp.unicode");
  if (flags.includes("y")) found.push("javascript.builtins.RegExp.sticky");
  return found;
}

function isInsideFunction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isFunctionLike(current)) return true;
  }
  return false;
}

/** Returns the features one file uses, with line numbers, and the modules it imports. */
function scanFile(file) {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const features = [];
  const imports = [];
  const add = (path, node) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    features.push({ path, file, line: line + 1 });
  };

  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !(ts.isImportDeclaration(node) && node.importClause?.isTypeOnly)
    ) {
      imports.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      add("javascript.operators.import", node);
      const [argument] = node.arguments;
      if (argument && ts.isStringLiteral(argument)) imports.push(argument.text);
    }
    if (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) {
      add("javascript.operators.import_meta", node);
    }
    if (
      (ts.isPropertyAccessExpression(node) ||
        ts.isElementAccessExpression(node) ||
        ts.isCallExpression(node)) &&
      node.questionDotToken
    ) {
      add("javascript.operators.optional_chaining", node);
    }
    if (ts.isBinaryExpression(node)) {
      const kind = node.operatorToken.kind;
      if (kind === ts.SyntaxKind.QuestionQuestionToken) {
        add("javascript.operators.nullish_coalescing", node);
      } else if (kind === ts.SyntaxKind.QuestionQuestionEqualsToken) {
        add("javascript.operators.nullish_coalescing_assignment", node);
      } else if (kind === ts.SyntaxKind.BarBarEqualsToken) {
        add("javascript.operators.logical_or_assignment", node);
      } else if (kind === ts.SyntaxKind.AmpersandAmpersandEqualsToken) {
        add("javascript.operators.logical_and_assignment", node);
      } else if (kind === ts.SyntaxKind.AsteriskAsteriskToken) {
        add("javascript.operators.exponentiation", node);
      } else if (kind === ts.SyntaxKind.InKeyword && ts.isPrivateIdentifier(node.left)) {
        add("javascript.classes.private_class_fields_in", node);
      }
    }
    if (ts.isPropertyDeclaration(node)) {
      add(
        ts.isPrivateIdentifier(node.name)
          ? "javascript.classes.private_class_fields"
          : "javascript.classes.public_class_fields",
        node,
      );
    }
    if (
      (ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) &&
      ts.isPrivateIdentifier(node.name)
    ) {
      add("javascript.classes.private_class_methods", node);
    }
    if (ts.isClassStaticBlockDeclaration(node)) {
      add("javascript.classes.static.initialization_blocks", node);
    }
    if (ts.isNumericLiteral(node) && node.getText(source).includes("_")) {
      add("javascript.grammar.numeric_separators", node);
    }
    if (ts.isBigIntLiteral(node)) add("javascript.builtins.BigInt", node);
    if (ts.isRegularExpressionLiteral(node)) {
      const literal = node.text;
      const end = literal.lastIndexOf("/");
      for (const path of regexFeatures(literal.slice(1, end), literal.slice(end + 1)))
        add(path, node);
    }
    if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "RegExp" &&
      node.arguments?.[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      const flags =
        node.arguments[1] && ts.isStringLiteralLike(node.arguments[1])
          ? node.arguments[1].text
          : "";
      for (const path of regexFeatures(node.arguments[0].text, flags)) add(path, node);
    }
    if (ts.isCatchClause(node) && !node.variableDeclaration) {
      add("javascript.statements.try_catch.optional_catch_binding", node);
    }
    if (ts.isSpreadAssignment(node))
      add("javascript.operators.spread.spread_in_object_literals", node);
    if (
      ts.isBindingElement(node) &&
      node.dotDotDotToken &&
      ts.isObjectBindingPattern(node.parent)
    ) {
      add("javascript.operators.destructuring.rest_in_objects", node);
    }
    if (ts.isForOfStatement(node) && node.awaitModifier)
      add("javascript.statements.for_await_of", node);
    if (ts.isAwaitExpression(node) && !isInsideFunction(node)) {
      add("javascript.operators.await.top_level", node);
    }
    if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text;
      if (ts.isIdentifier(node.expression)) {
        const path = own(STATIC_MEMBERS, `${node.expression.text}.${name}`);
        if (path) add(path, node);
      }
      if (
        ts.isCallExpression(node.parent) &&
        node.parent.expression === node &&
        own(METHODS, name)
      ) {
        add(own(METHODS, name), node);
      }
      if (own(PROPERTIES, name)) add(own(PROPERTIES, name), node);
    }
    if (ts.isIdentifier(node) && own(GLOBALS, node.text)) {
      const parent = node.parent;
      const isName =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node) ||
        ts.isImportSpecifier(parent) ||
        ts.isBindingElement(parent) ||
        ts.isParameter(parent) ||
        ts.isVariableDeclaration(parent) ||
        (ts.isMethodDeclaration(parent) && parent.name === node);
      if (!isName) add(own(GLOBALS, node.text), node);
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ["addEventListener", "removeEventListener"].includes(node.expression.name.text) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      own(EVENTS, node.arguments[0].text)
    ) {
      add(own(EVENTS, node.arguments[0].text), node);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { features, imports };
}

// ---------------------------------------------------------------------------------------------
// Module graph

const manifests = new Map(
  PACKAGES.map((name) => {
    const dir = join(root, "packages", name);
    return [
      `@ethiopic/${name}`,
      { dir, manifest: JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) },
    ];
  }),
);

function entryFile(specifier) {
  const match = /^(@ethiopic\/[^/]+)(\/.*)?$/.exec(specifier);
  if (!match) return null;
  const pkg = manifests.get(match[1]);
  if (!pkg) return null;
  const conditions = pkg.manifest.exports[`.${match[2] ?? ""}`];
  if (!conditions) throw new Error(`${specifier} is not exported`);
  const file = join(pkg.dir, conditions.default);
  if (!existsSync(file))
    throw new Error(`${relative(root, file)} is missing: run pnpm build first`);
  return file;
}

const scanned = new Map();
function collect(entry) {
  const files = new Set();
  const frameworks = new Set();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop();
    if (files.has(file)) continue;
    files.add(file);
    if (!scanned.has(file)) scanned.set(file, scanFile(file));
    for (const specifier of scanned.get(file).imports) {
      if (specifier.startsWith(".")) queue.push(resolve(dirname(file), specifier));
      else if (specifier.startsWith("@ethiopic/")) queue.push(entryFile(specifier));
      else frameworks.add(specifier);
    }
  }
  return { files, frameworks };
}

// ---------------------------------------------------------------------------------------------
// Versions

function lookup(path) {
  let node = bcd;
  for (const key of path.split(".")) {
    node = node?.[key];
    if (!node) throw new Error(`Unknown BCD path ${path}`);
  }
  if (!node.__compat) throw new Error(`BCD path ${path} has no compatibility data`);
  return node.__compat;
}

/**
 * The version a browser supports a feature from, or null if it doesn't. Partial support counts
 * only with `partial: true`, for display.
 */
function supportedFrom(compat, browser, { partial = false } = {}) {
  const statements = [compat.support[browser] ?? []].flat();
  for (const statement of statements) {
    if (
      statement.flags ||
      statement.prefix ||
      statement.alternative_name ||
      statement.version_removed ||
      (statement.partial_implementation && !partial)
    ) {
      continue;
    }
    const added = statement.version_added;
    if (typeof added !== "string" || added === "preview") return null;
    const version = added.replace("≤", "");
    return statement.partial_implementation ? `${version} (partial)` : version;
  }
  return null;
}

function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let index = 0; index < Math.max(pa.length, pb.length); index++) {
    const difference = (pa[index] ?? 0) - (pb[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

function featureName(path) {
  const parts = path.split(".");
  if (parts[0] === "api" || (parts[0] === "javascript" && parts[1] === "builtins")) {
    const [owner, member] = parts.slice(parts[0] === "api" ? 1 : 2);
    if (member === undefined) return owner;
    return member === owner ? `${owner}()` : `${owner}.${member}`;
  }
  return parts.at(-1).replaceAll("_", " ");
}

// ---------------------------------------------------------------------------------------------
// Report

const rows = [];
const enhancementRows = new Map();
for (const name of PACKAGES) {
  const { manifest } = manifests.get(`@ethiopic/${name}`);
  for (const subpath of Object.keys(manifest.exports)) {
    if (subpath === "./package.json") continue;
    const specifier = `@ethiopic/${name}${subpath === "." ? "" : subpath.slice(1)}`;
    const { files } = collect(entryFile(specifier));
    const uses = new Map();
    for (const file of files) {
      for (const use of scanned.get(file).features) {
        if (!uses.has(use.path)) uses.set(use.path, []);
        uses.get(use.path).push(use);
      }
    }
    const minimum = {};
    const limitedBy = {};
    for (const [browser] of BROWSERS) {
      minimum[browser] = "1";
      limitedBy[browser] = new Set();
    }
    for (const path of [...uses.keys()].sort()) {
      if (ENHANCEMENTS[path]) {
        if (!enhancementRows.has(path)) enhancementRows.set(path, new Set());
        enhancementRows.get(path).add(specifier);
        continue;
      }
      const compat = lookup(path);
      for (const [browser] of BROWSERS) {
        const version = supportedFrom(compat, browser);
        if (version === null) {
          minimum[browser] = null;
          limitedBy[browser] = new Set([path]);
        } else if (minimum[browser] !== null) {
          const order = compareVersions(version, minimum[browser]);
          if (order > 0) {
            minimum[browser] = version;
            limitedBy[browser] = new Set([path]);
          } else if (order === 0) {
            limitedBy[browser].add(path);
          }
        }
      }
    }
    rows.push({ specifier, minimum, limitedBy });
    if (args.has("--verbose")) {
      console.log(`\n${specifier}`);
      for (const [path, list] of [...uses].sort()) {
        const where = list.slice(0, 3).map((use) => `${relative(root, use.file)}:${use.line}`);
        console.log(
          `  ${path}${ENHANCEMENTS[path] ? " (enhancement)" : ""}: ${where.join(", ")}${list.length > 3 ? ` (+${list.length - 3})` : ""}`,
        );
      }
    }
  }
}

const header = `| Entry point | ${BROWSERS.map(([, label]) => label).join(" | ")} | Set by |`;
const divider = `| --- | ${BROWSERS.map(() => "---").join(" | ")} | --- |`;
const lines = rows.map(({ specifier, minimum, limitedBy }) => {
  const reasons = new Set();
  for (const [browser] of BROWSERS) {
    for (const path of limitedBy[browser]) {
      if (minimum[browser] === null || compareVersions(minimum[browser], "1") > 0)
        reasons.add(featureName(path));
    }
  }
  const versions = BROWSERS.map(([browser]) => minimum[browser] ?? "no");
  return `| \`${specifier}\` | ${versions.join(" | ")} | ${[...reasons].sort().join(", ")} |`;
});
const enhancements = [...enhancementRows].map(([path, specifiers]) => {
  const compat = lookup(path);
  const versions = BROWSERS.map(
    ([browser]) => supportedFrom(compat, browser, { partial: true }) ?? "no",
  );
  return `| ${featureName(path)} | ${versions.join(" | ")} | ${ENHANCEMENTS[path]} |`;
});

const markdown = `# Browser support

<!-- Generated by scripts/browser-support.mjs from the built packages. Don't edit by hand: run \`pnpm browser-support\` after \`pnpm build\`. -->

The minimum browser version each entry point needs, worked out from the code it loads. \`scripts/browser-support.mjs\` parses every built file an entry point imports, lists the JavaScript syntax and the built-in and DOM APIs it uses, and looks each one up in [MDN's browser compatibility data](https://github.com/mdn/browser-compat-data) (version ${bcdVersion}). The highest version per browser is the minimum. \`pnpm check\` fails when this page no longer matches the code.

Server-side code (Node.js 22.12 or later) needs nothing more: the minimums apply to browsers. Edge is the Chromium-based Edge. "Set by" names the features that set the minimum in at least one browser.

${header}
${divider}
${lines.join("\n")}

## Enhancements

The code checks for these features before using them, and falls back when they're missing. They don't raise the minimums above.

| Feature | ${BROWSERS.map(([, label]) => label).join(" | ")} | Without it |
| --- | ${BROWSERS.map(() => "---").join(" | ")} | --- |
${enhancements.join("\n")}

## What else to know

- **What was tested.** The playground's end-to-end tests run in current Chrome, Firefox and WebKit (Playwright's builds, on Linux). The minimums above come from compatibility data, not from tests in those old versions.
- **Live typing** also depends on how a browser's keyboard sends text. Most Android keyboards insert whole words rather than single keystrokes, which the keyboard leaves alone; see the [keyboard guide](keyboard.md#phones-and-tablets).
- **CSS.** The generated typography stylesheet has its own requirements, listed in the [\`@ethiopic/typography\` README](../packages/typography/README.md#browser-support).
- **Older browsers.** To support browsers below these minimums, transpile the packages with your bundler (for example Vite's \`build.target\`) and add polyfills for the APIs named above.
`;

if (args.has("--check")) {
  const current = existsSync(output) ? readFileSync(output, "utf8") : "";
  const formatted = await format(markdown);
  if (current !== formatted) {
    console.error(
      "docs/browser-support.md is out of date: run pnpm build && pnpm browser-support.",
    );
    process.exit(1);
  }
  console.log("docs/browser-support.md is up to date.");
} else {
  writeFileSync(output, await format(markdown));
  console.log(`Wrote ${relative(root, output)}.`);
}

async function format(text) {
  const prettier = await import("prettier");
  const options = (await prettier.resolveConfig(output)) ?? {};
  return prettier.format(text, { ...options, filepath: output });
}
