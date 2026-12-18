import { EthiopicError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";

import {
  BLOCK_ELEMENTS,
  createTypography,
  createTypographyStylesheet,
  createTypographyVariables,
} from "../index.js";

/** The rules of a generated stylesheet, as [selector, declarations] pairs. */
function parseRules(css: string): [string, Record<string, string>][] {
  const withoutComments = css.replace(/\/\*[^*]*\*\//g, "");
  const rules: [string, Record<string, string>][] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations: Record<string, string> = {};
    for (const line of (match[2] ?? "").split(";")) {
      const separator = line.indexOf(":");
      if (separator > 0)
        declarations[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
    }
    rules.push([(match[1] ?? "").trim(), declarations]);
  }
  return rules;
}

/** Splits a selector list at its top-level commas. */
function topLevelParts(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of list) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (character === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  return [...parts, current.trim()];
}

function braceBalance(css: string): boolean {
  let depth = 0;
  for (const character of css.replace(/"(?:[^"\\]|\\.)*"/g, "")) {
    if (character === "{") depth += 1;
    if (character === "}") depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

const ETHIOPIC_MATCH =
  ":is(:lang(am), :lang(ti), :lang(gez), :lang(tig), :lang(byn), :lang(om-Ethi), :lang(und-Ethi))" +
  ":not(:lang(am-Latn), :lang(ti-Latn), :lang(gez-Latn), :lang(tig-Latn), :lang(byn-Latn))";

describe("createTypographyVariables", () => {
  it("names every per-script setting for Ethiopic, then Latin", () => {
    const names = Object.keys(createTypography().variables());
    expect(names.slice(0, 4)).toEqual([
      "--ethiopic-font-family",
      "--latin-font-family",
      "--ethiopic-font-weight",
      "--latin-font-weight",
    ]);
    expect(names).toContain("--ethiopic-font-synthesis-style");
    expect(names).toContain("--latin-underline-offset");
    expect(names.slice(-14)).toEqual([
      "--font-size-xs",
      "--font-size-sm",
      "--font-size-base",
      "--font-size-lg",
      "--font-size-xl",
      "--font-size-2xl",
      "--font-size-3xl",
      "--font-size-4xl",
      "--font-size-h1",
      "--font-size-h2",
      "--font-size-h3",
      "--font-size-h4",
      "--font-size-h5",
      "--font-size-h6",
    ]);
    expect(names).not.toContain("--measure");
  });

  it("writes values as CSS", () => {
    const variables = createTypography({
      preset: "formal-reports",
      ethiopic: { synthesis: { weight: false }, underline: { thickness: 0.08, offset: 0 } },
      letterSpacing: { latin: 0.015 },
    }).variables();
    expect(variables["--ethiopic-font-synthesis-weight"]).toBe("none");
    expect(variables["--ethiopic-font-synthesis-style"]).toBe("none");
    expect(variables["--latin-font-synthesis-style"]).toBe("auto");
    expect(variables["--ethiopic-underline-thickness"]).toBe("0.08em");
    expect(variables["--ethiopic-underline-offset"]).toBe("0");
    expect(variables["--latin-letter-spacing"]).toBe("0.015em");
    expect(variables["--ethiopic-letter-spacing"]).toBe("normal");
    expect(variables["--measure"]).toBe("80ch");
    expect(variables["--font-size-h1"]).toBe("2.4883rem");
  });

  it("adds a prefix", () => {
    const typography = createTypography();
    expect(Object.keys(typography.variables({ prefix: "eth" }))[0]).toBe(
      "--eth-ethiopic-font-family",
    );
    expect(Object.keys(typography.variables({ prefix: "eth-" }))[0]).toBe(
      "--eth-ethiopic-font-family",
    );
    expect(Object.keys(typography.variables({ prefix: "" }))[0]).toBe("--ethiopic-font-family");
    for (const prefix of ["-x", "1x", "x y", "x;"]) {
      expect(() => typography.variables({ prefix }), prefix).toThrow(EthiopicError);
    }
  });

  it("is the same through the free function", () => {
    const typography = createTypography();
    expect(createTypographyVariables(typography.config)).toEqual(typography.variables());
  });
});

describe("toCss", () => {
  it("writes the variables as one rule", () => {
    const css = createTypography().toCss({ selector: ".app" });
    const rules = parseRules(css);
    expect(rules).toHaveLength(1);
    expect(rules[0]?.[0]).toBe(".app");
    expect(css.endsWith("}\n")).toBe(true);
  });
});

describe("toStylesheet", () => {
  const typography = createTypography();
  const css = typography.toStylesheet();
  const rules = parseRules(css);
  const find = (selector: string) => rules.find(([candidate]) => candidate === selector)?.[1];

  it("starts with the variables, with no specificity", () => {
    expect(css.startsWith("/* @ethiopic/typography, preset general-web. */\n:where(:root) {")).toBe(
      true,
    );
    expect(rules[0]?.[1]).toEqual(typography.variables());
  });

  it("gives every element with a language the fonts and spacing of its script", () => {
    expect(find(":where(:root, [lang])")).toEqual({
      "--typography-font-weight-bold": "var(--latin-font-weight-bold)",
      "--typography-heading-font-weight": "var(--latin-heading-font-weight)",
      "--typography-heading-line-height": "var(--latin-heading-line-height)",
      "--typography-underline-thickness": "var(--latin-underline-thickness)",
      "font-family": "var(--latin-font-family)",
      "letter-spacing": "var(--latin-letter-spacing)",
      "word-spacing": "var(--latin-word-spacing)",
      "word-break": "var(--latin-word-break)",
      "font-synthesis-weight": "var(--latin-font-synthesis-weight)",
      "font-synthesis-style": "var(--latin-font-synthesis-style)",
      "text-underline-offset": "var(--latin-underline-offset)",
    });
    const ethiopic = find(`:where([lang]${ETHIOPIC_MATCH})`);
    expect(ethiopic?.["font-family"]).toBe("var(--ethiopic-font-family)");
    expect(ethiopic?.["--typography-heading-line-height"]).toBe(
      "var(--ethiopic-heading-line-height)",
    );
    // Inline elements don't change the weight or line height around them.
    expect(ethiopic).not.toHaveProperty("line-height");
    expect(ethiopic).not.toHaveProperty("font-weight");
  });

  it("gives block elements with a language the weight and line height of their script", () => {
    const blocks = `:is(${BLOCK_ELEMENTS.join(", ")})`;
    expect(find(`:where(:root, [lang]${blocks})`)).toEqual({
      "font-weight": "var(--latin-font-weight)",
      "line-height": "var(--latin-line-height)",
    });
    expect(find(`:where([lang]${blocks}${ETHIOPIC_MATCH})`)).toEqual({
      "font-weight": "var(--ethiopic-font-weight)",
      "line-height": "var(--ethiopic-line-height)",
    });
    for (const bold of ["th", "dt", "h1", "legend", "caption", "span", "a"]) {
      expect(BLOCK_ELEMENTS, bold).not.toContain(bold);
    }
  });

  it("orders the rules so Ethiopic wins over Latin", () => {
    const selectors = rules.map(([selector]) => selector);
    const latin = selectors.indexOf(":where(:root, [lang])");
    const ethiopic = selectors.indexOf(`:where([lang]${ETHIOPIC_MATCH})`);
    expect(latin).toBeGreaterThan(0);
    expect(ethiopic).toBeGreaterThan(latin);
    expect(selectors.findIndex((selector) => selector.includes("h1"))).toBeGreaterThan(ethiopic);
  });

  it("styles headings, bold and links from the script they are in", () => {
    expect(find(":where(body)")).toEqual({ "font-size": "var(--font-size-base)" });
    expect(find(":where(h1, h2, h3, h4, h5, h6)")).toEqual({
      "font-weight": "var(--typography-heading-font-weight)",
      "line-height": "var(--typography-heading-line-height)",
    });
    expect(find(":where(h3)")).toEqual({ "font-size": "var(--font-size-h3)" });
    expect(find(":where(b, strong)")).toEqual({
      "font-weight": "var(--typography-font-weight-bold)",
    });
    expect(find(":where(a, u, ins)")).toEqual({
      "text-decoration-thickness": "var(--typography-underline-thickness)",
    });
    // Defaults need no rules: start alignment, browser italics, proportional digits.
    expect(css).not.toContain(":where(em");
    expect(css).not.toContain("text-align");
    expect(css).not.toContain("tabular-nums");
    expect(css).not.toContain("font-kerning");
  });

  it("wraps every selector in :where()", () => {
    for (const [selector] of rules) expect(selector.startsWith(":where("), selector).toBe(true);
  });

  it("never sets the text direction", () => {
    for (const preset of ["general-web", "government-documents", "editorial"]) {
      const sheet = createTypography({ preset, textAlign: "end" }).toStylesheet();
      expect(sheet).not.toMatch(/direction|unicode-bidi|rtl|\bleft\b|\bright\b/);
    }
  });

  it("adds the rules that presets and options ask for", () => {
    const sheet = createTypography({
      preset: "government-documents",
      textAlign: "justify",
      tabularNumbers: "all",
      kerning: "normal",
    }).toStylesheet();
    const parsed = parseRules(sheet);
    const get = (selector: string) => parsed.find(([candidate]) => candidate === selector)?.[1];
    expect(get(":where(h1, h2)")).toEqual({ "text-align": "center" });
    expect(get(":where(p, li, dd, blockquote)")).toEqual({ "text-align": "justify" });
    expect(get(":where(body)")).toEqual({
      "font-size": "var(--font-size-base)",
      "font-kerning": "normal",
      "font-variant-numeric": "tabular-nums",
    });
    expect(get(`:where(em${ETHIOPIC_MATCH})`)).toEqual({
      "font-style": "normal",
      "font-weight": "var(--typography-font-weight-bold)",
      "text-decoration-line": "none",
    });
    expect(get(":where(em)")).toBeUndefined();

    const dashboard = parseRules(
      createTypography({ preset: "administrative-dashboard" }).toStylesheet(),
    );
    expect(dashboard.find(([selector]) => selector === ":where(table)")?.[1]).toEqual({
      "font-variant-numeric": "tabular-nums",
    });
  });

  it("writes each emphasis style in full, so one script's can undo the other's", () => {
    const sheet = createTypography({
      latin: { emphasis: "underline" },
      ethiopic: { emphasis: "italic" },
    }).toStylesheet();
    const parsed = parseRules(sheet);
    expect(parsed.find(([selector]) => selector === ":where(em)")?.[1]).toEqual({
      "font-style": "normal",
      "font-weight": "inherit",
      "text-decoration-line": "underline",
    });
    expect(parsed.find(([selector]) => selector === `:where(em${ETHIOPIC_MATCH})`)?.[1]).toEqual({
      "font-style": "italic",
      "font-weight": "inherit",
      "text-decoration-line": "none",
    });
    // The same style for both scripts needs one rule.
    const same = createTypography({ latin: { emphasis: "bold" }, ethiopic: { emphasis: "bold" } });
    expect(same.toStylesheet().match(/:where\(em/g)).toHaveLength(1);
  });

  it("leaves out element rules on request", () => {
    const sheet = createTypography({ preset: "editorial" }).toStylesheet({ elements: false });
    expect(sheet).not.toMatch(/:where\(h1|strong|:where\(em/);
    expect(sheet).toContain(":where(body)");
  });

  it("works without Ethiopic languages", () => {
    const sheet = createTypography({ languages: [], latin: { emphasis: "bold" } }).toStylesheet();
    expect(sheet).not.toContain(":lang(");
    expect(sheet).toContain(":where(em)");
    expect(braceBalance(sheet)).toBe(true);
  });

  it("excludes only the Latin variants of languages without a script subtag", () => {
    const sheet = createTypography({ languages: ["om-Ethi", "und-Ethi"] }).toStylesheet();
    expect(sheet).toContain("[lang]:is(:lang(om-Ethi), :lang(und-Ethi))) {");
    expect(sheet).not.toContain("-Latn");
  });

  it("limits itself to a scope", () => {
    const sheet = createTypography().toStylesheet({ scope: "#preview" });
    const parsed = parseRules(sheet);
    const selectors = parsed.map(([selector]) => selector);
    expect(selectors[0]).toBe(":where(#preview)");
    expect(selectors).toContain(":where(#preview, #preview [lang])");
    expect(selectors).toContain(
      `:where(#preview[lang]${ETHIOPIC_MATCH}, #preview [lang]${ETHIOPIC_MATCH})`,
    );
    expect(selectors).toContain(":where(#preview)");
    expect(selectors).toContain(
      ":where(#preview h1, #preview h2, #preview h3, #preview h4, #preview h5, #preview h6)",
    );
    expect(sheet).not.toMatch(/:root|:where\(body/);
    for (const selector of selectors) {
      // Every selector inside :where() starts with the scope.
      for (const part of topLevelParts(selector.slice(":where(".length, -1))) {
        expect(part.startsWith("#preview"), part).toBe(true);
      }
    }
  });

  it("refuses scopes that could break out of the stylesheet", () => {
    const unsafe = [
      "",
      "  ",
      ".a { color: red } .b",
      ".a;",
      "@media print",
      ".a /* x */",
      ".a\\7b",
      ".a</style>",
      ".a, .b",
      ".a)",
      ".a(",
      "x".repeat(201),
      ".a\n.b",
    ];
    for (const scope of unsafe) {
      expect(() => typography.toStylesheet({ scope }), JSON.stringify(scope)).toThrow(
        EthiopicError,
      );
    }
    expect(typography.toStylesheet({ scope: ":is(.a, .b)" })).toContain(":where(:is(.a, .b))");
    expect(() => typography.toCss({ selector: "html { }" })).toThrow(EthiopicError);
  });

  it("puts everything in a cascade layer on request", () => {
    const sheet = typography.toStylesheet({ layer: "ethiopic.typography" });
    expect(sheet.split("\n")[1]).toBe("@layer ethiopic.typography {");
    expect(sheet.endsWith("\n}\n")).toBe(true);
    expect(sheet).toContain("\n  :where(:root) {\n    --ethiopic-font-family:");
    expect(braceBalance(sheet)).toBe(true);
    for (const layer of ["", "a b", "a{", "1a", "a..b"]) {
      expect(() => typography.toStylesheet({ layer }), layer).toThrow(EthiopicError);
    }
  });

  it("prefixes every custom property", () => {
    const sheet = typography.toStylesheet({ prefix: "eth" });
    const names = sheet.match(/--[a-z0-9-]+/g) ?? [];
    expect(names.length).toBeGreaterThan(50);
    for (const name of names) expect(name.startsWith("--eth-"), name).toBe(true);
  });

  it("escapes family names, so they can't end the rule or the <style> element", () => {
    const sheet = createTypography({
      latin: { family: 'Evil"; } body { color: red } </style><script>', fallbacks: ["a\\b"] },
    }).toStylesheet();
    expect(braceBalance(sheet)).toBe(true);
    expect(sheet).not.toMatch(/<\/style|<script/i);
    expect(sheet).toContain('"Evil\\"; } body { color: red } \\3c /style>\\3c script>"');
    expect(sheet).toContain('"a\\\\b"');
  });

  it("is the same through the free function", () => {
    expect(createTypographyStylesheet(typography.config, { layer: "x" })).toBe(
      typography.toStylesheet({ layer: "x" }),
    );
  });
});
