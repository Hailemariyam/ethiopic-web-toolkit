import { latinVariants } from "../configuration/languages.js";
import { assertResolved } from "../configuration/resolve.js";
import { HEADING_LEVELS } from "../tokens/scale.js";
import type { EmphasisStyle, ResolvedTypography, Script } from "../types.js";
import { checkLayer, checkSelector, normalizePrefix, rule } from "./syntax.js";
import { createTypographyVariables } from "./variables.js";

/**
 * Block elements that take a script's body weight and line height when they carry a `lang`
 * attribute. Inline elements (`span`, `a`, `em`, …) switch only fonts and spacing, so a word in
 * the other script keeps the weight of its heading and doesn't change the height of its line.
 * Elements that browsers make bold (`th`, `dt`, headings, `legend`, `caption`) aren't listed,
 * so a `lang` attribute doesn't take that away.
 */
export const BLOCK_ELEMENTS: readonly string[] = Object.freeze([
  "html",
  "body",
  "main",
  "article",
  "section",
  "aside",
  "nav",
  "header",
  "footer",
  "div",
  "p",
  "blockquote",
  "figure",
  "figcaption",
  "ul",
  "ol",
  "li",
  "dl",
  "dd",
  "table",
  "td",
  "address",
  "details",
  "form",
  "fieldset",
  "pre",
]);

export interface StylesheetOptions {
  /** Prepended to every custom property name, as in {@link createTypographyVariables}. */
  readonly prefix?: string;
  /**
   * Limit the stylesheet to one element and its descendants, such as `.article` or `#preview`.
   * Default `:root`, the whole document.
   */
  readonly scope?: string;
  /** Put every rule in this cascade layer, so any unlayered rule of yours wins. */
  readonly layer?: string;
  /**
   * Include rules for headings, bold, links, emphasis, paragraphs and tables. Default true; with
   * false, only the variables and the language rules.
   */
  readonly elements?: boolean;
}

type Declarations = (readonly [string, string])[];

const EMPHASIS: Readonly<Record<EmphasisStyle, (bold: string) => Declarations>> = {
  italic: () => [
    ["font-style", "italic"],
    ["font-weight", "inherit"],
    ["text-decoration-line", "none"],
  ],
  bold: (bold) => [
    ["font-style", "normal"],
    ["font-weight", bold],
    ["text-decoration-line", "none"],
  ],
  underline: () => [
    ["font-style", "normal"],
    ["font-weight", "inherit"],
    ["text-decoration-line", "underline"],
  ],
};

/**
 * A stylesheet that applies the typography by language. Every element with a `lang` attribute
 * gets the font stack and spacing of its script, and block elements also its weight and line
 * height; headings, bold, links and emphasis follow the script of the text they are in. Elements
 * in an Ethiopic-script language (`config.languages`) get the Ethiopic settings and every other
 * element the Latin ones, so tag your content with `lang`. The stylesheet never sets `direction`
 * or `unicode-bidi`: Ethiopic is written left to right, and mixed text keeps the Unicode
 * bidirectional behavior of its characters (SRS §9.3).
 *
 * Every selector is wrapped in `:where()`, which has no specificity, so any rule of yours wins,
 * and the variables stay live: change `--ethiopic-line-height` and the rules follow.
 */
export function createTypographyStylesheet(
  config: ResolvedTypography,
  options: StylesheetOptions = {},
): string {
  assertResolved(config);
  const prefix = normalizePrefix(options.prefix);
  const scope = checkSelector(options.scope ?? ":root");
  const layer = options.layer === undefined ? undefined : checkLayer(options.layer);
  const global = scope === ":root";

  const variable = (script: Script, name: string) => `var(--${prefix}${script}-${name})`;
  const active = (name: string) => `--${prefix}typography-${name}`;
  // Descendants of the scope; with a scope, the scope element itself too when `self` is given.
  const within = (selectors: readonly string[], self?: string): string[] => {
    if (global) return [...selectors];
    return [
      ...(self === undefined ? [] : [`${scope}${self}`]),
      ...selectors.map((s) => `${scope} ${s}`),
    ];
  };
  const where = (selectors: readonly string[]) => `:where(${selectors.join(", ")})`;

  const languages = config.languages.map((tag) => `:lang(${tag})`);
  const latin = latinVariants(config.languages).map((tag) => `:lang(${tag})`);
  const ethiopic =
    languages.length === 0
      ? undefined
      : `:is(${languages.join(", ")})${latin.length > 0 ? `:not(${latin.join(", ")})` : ""}`;
  const blocks = `:is(${BLOCK_ELEMENTS.join(", ")})`;

  const contextDeclarations = (script: Script): Declarations => [
    [active("font-weight-bold"), variable(script, "font-weight-bold")],
    [active("heading-font-weight"), variable(script, "heading-font-weight")],
    [active("heading-line-height"), variable(script, "heading-line-height")],
    [active("underline-thickness"), variable(script, "underline-thickness")],
    ["font-family", variable(script, "font-family")],
    ["letter-spacing", variable(script, "letter-spacing")],
    ["word-spacing", variable(script, "word-spacing")],
    ["word-break", variable(script, "word-break")],
    ["font-synthesis-weight", variable(script, "font-synthesis-weight")],
    ["font-synthesis-style", variable(script, "font-synthesis-style")],
    ["text-underline-offset", variable(script, "underline-offset")],
  ];
  const blockDeclarations = (script: Script): Declarations => [
    ["font-weight", variable(script, "font-weight")],
    ["line-height", variable(script, "line-height")],
  ];

  const rules: string[] = [
    rule(where([scope]), Object.entries(createTypographyVariables(config, { prefix }))),
    // Latin first, for the document and every element with a language; then Ethiopic for the
    // elements whose language is Ethiopic-script, which wins because it comes later.
    rule(where([scope, ...within(["[lang]"])]), contextDeclarations("latin")),
  ];
  if (ethiopic) {
    rules.push(
      rule(
        where(within([`[lang]${ethiopic}`], `[lang]${ethiopic}`)),
        contextDeclarations("ethiopic"),
      ),
    );
  }
  rules.push(rule(where([scope, ...within([`[lang]${blocks}`])]), blockDeclarations("latin")));
  if (ethiopic) {
    rules.push(
      rule(
        where(within([`[lang]${blocks}${ethiopic}`], `[lang]${ethiopic}`)),
        blockDeclarations("ethiopic"),
      ),
    );
  }

  const base: Declarations = [["font-size", `var(--${prefix}font-size-base)`]];
  if (config.kerning !== "auto") base.push(["font-kerning", config.kerning]);
  if (config.tabularNumbers === "all") base.push(["font-variant-numeric", "tabular-nums"]);
  rules.push(rule(where([global ? "body" : scope]), base));

  if (options.elements !== false) {
    rules.push(
      rule(where(within(HEADING_LEVELS)), [
        ["font-weight", `var(${active("heading-font-weight")})`],
        ["line-height", `var(${active("heading-line-height")})`],
      ]),
      ...HEADING_LEVELS.map((level) =>
        rule(where(within([level])), [["font-size", `var(--${prefix}font-size-${level})`]]),
      ),
    );
    if (config.titleAlign === "center") {
      rules.push(rule(where(within(["h1", "h2"])), [["text-align", "center"]]));
    }
    const bold = `var(${active("font-weight-bold")})`;
    rules.push(
      rule(where(within(["b", "strong"])), [["font-weight", bold]]),
      rule(where(within(["a", "u", "ins"])), [
        ["text-decoration-thickness", `var(${active("underline-thickness")})`],
      ]),
    );
    // Browsers make <em> italic, so a rule is needed only for another style, or to return
    // Ethiopic emphasis to italic when Latin emphasis isn't.
    const latinEmphasis = config.latin.emphasis;
    const ethiopicEmphasis = config.ethiopic.emphasis;
    if (latinEmphasis !== "italic") {
      rules.push(rule(where(within(["em"])), EMPHASIS[latinEmphasis](bold)));
    }
    if (ethiopic && ethiopicEmphasis !== latinEmphasis) {
      rules.push(rule(where(within([`em${ethiopic}`])), EMPHASIS[ethiopicEmphasis](bold)));
    }
    if (config.textAlign !== "start") {
      rules.push(
        rule(where(within(["p", "li", "dd", "blockquote"])), [["text-align", config.textAlign]]),
      );
    }
    if (config.tabularNumbers === "tables") {
      rules.push(rule(where(within(["table"])), [["font-variant-numeric", "tabular-nums"]]));
    }
  }

  const header = `/* @ethiopic/typography, preset ${config.preset}. */`;
  const body = rules.join("\n\n");
  if (layer === undefined) return `${header}\n${body}\n`;
  const indented = body
    .split("\n")
    .map((line) => (line === "" ? line : `  ${line}`))
    .join("\n");
  return `${header}\n@layer ${layer} {\n${indented}\n}\n`;
}
