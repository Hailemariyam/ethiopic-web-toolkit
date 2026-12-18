import ts from "typescript";
import { describe, expect, it } from "vitest";
import type { IntegrationSettings } from "./snippets.js";
import {
  formatValue,
  FRAMEWORKS,
  integrationFiles,
  installCommand,
  PACKAGE_EXAMPLES,
} from "./snippets.js";

const base: IntegrationSettings = {
  framework: "react",
  packageManager: "pnpm",
  layout: "amharic-mnemonic",
  preset: "government-documents",
  language: "om",
  languageTag: "om-Ethi",
};

const everyFramework = FRAMEWORKS.map(({ id }) => ({ ...base, framework: id }));

/** The script in a file: all of a .js/.ts file, the <script> of a .vue file, none of HTML. */
function scriptOf(name: string, code: string): { code: string; kind: ts.ScriptKind } | null {
  if (name.endsWith(".vue")) {
    const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(code)?.[1];
    return script === undefined ? null : { code: script, kind: ts.ScriptKind.TS };
  }
  if (name.endsWith(".tsx")) return { code, kind: ts.ScriptKind.TSX };
  if (name.endsWith(".ts")) return { code, kind: ts.ScriptKind.TS };
  if (name.endsWith(".js") || name.endsWith(".mjs") || name.startsWith("@ethiopic/")) {
    return { code, kind: ts.ScriptKind.TS };
  }
  return null;
}

function parse(name: string, code: string, kind: ts.ScriptKind): ts.SourceFile {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, kind);
  const diagnostics = (file as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics;
  expect(
    diagnostics.map((entry) => entry.messageText),
    name,
  ).toEqual([]);
  return file;
}

/** Named imports from @ethiopic/* packages: [specifier, name]. */
function ethiopicImports(file: ts.SourceFile): [string, string][] {
  const found: [string, string][] = [];
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const specifier = statement.moduleSpecifier.text;
    const bindings = statement.importClause?.namedBindings;
    if (!specifier.startsWith("@ethiopic/") || !bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) found.push([specifier, element.name.text]);
  }
  return found;
}

describe("integration snippets", () => {
  it("install the packages each framework needs", () => {
    expect(installCommand(base)).toBe("pnpm add @ethiopic/react @ethiopic/typography");
    expect(installCommand({ ...base, packageManager: "npm", framework: "vue" })).toBe(
      "npm install @ethiopic/vue @ethiopic/typography",
    );
    expect(installCommand({ ...base, packageManager: "yarn", framework: "element" })).toBe(
      "yarn add @ethiopic/web-components @ethiopic/typography",
    );
  });

  it("use the chosen layout, preset and language tag", () => {
    for (const settings of everyFramework) {
      const code = integrationFiles(settings)
        .map((file) => file.code)
        .join("\n");
      expect(code, settings.framework).toContain("amharic-mnemonic");
      expect(code, settings.framework).toContain("government-documents");
    }
    const react = integrationFiles(base)[0]!.code;
    expect(react).toContain('<div lang="om-Ethi">');
    const vanilla = integrationFiles({ ...base, framework: "vanilla" });
    expect(vanilla[1]!.code).toContain('configure({ language: "om"');
  });

  it("are valid code that imports only what the packages export", async () => {
    const modules: Record<string, Record<string, unknown>> = {
      "@ethiopic/core": await import("@ethiopic/core"),
      "@ethiopic/keyboard": await import("@ethiopic/keyboard"),
      "@ethiopic/keyboard/dom": await import("@ethiopic/keyboard/dom"),
      "@ethiopic/fonts": await import("@ethiopic/fonts"),
      "@ethiopic/typography": await import("@ethiopic/typography"),
      "@ethiopic/typography/dom": await import("@ethiopic/typography/dom"),
      "@ethiopic/text-utils": await import("@ethiopic/text-utils"),
      "@ethiopic/react": await import("@ethiopic/react"),
      "@ethiopic/vue": await import("@ethiopic/vue"),
      "@ethiopic/web-components": await import("@ethiopic/web-components"),
    };
    const files = [
      ...everyFramework.flatMap((settings) => integrationFiles(settings)),
      ...PACKAGE_EXAMPLES,
    ];
    let checked = 0;
    for (const file of files) {
      const script = scriptOf(file.name, file.code);
      if (script === null) continue;
      const parsed = parse(file.name, script.code, script.kind);
      for (const [specifier, name] of ethiopicImports(parsed)) {
        expect(modules[specifier], `${file.name} imports ${specifier}`).toBeDefined();
        expect(name in modules[specifier]!, `${file.name}: ${name} from ${specifier}`).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("show the custom element's script, too", () => {
    const [html] = integrationFiles({ ...base, framework: "element" });
    expect(html!.code).toContain('<ethiopic-keyboard layout="amharic-mnemonic">');
    expect(html!.code).toContain(
      'import { defineEthiopicElements } from "@ethiopic/web-components";',
    );
  });
});

describe("formatValue", () => {
  it("writes values as code", () => {
    expect(formatValue("ሰላም")).toBe('"ሰላም"');
    expect(formatValue(1984)).toBe("1984");
    expect(formatValue(10n ** 20n)).toBe("100000000000000000000n");
    expect(formatValue(undefined)).toBe("undefined");
    expect(formatValue({ value: 2n, list: ["a"] })).toBe(
      '{\n  "value": "2n",\n  "list": [\n    "a"\n  ]\n}',
    );
  });
});
