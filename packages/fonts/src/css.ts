import type { CodePointRange } from "@ethiopic/core";
import { ETHIOPIC_BLOCKS, EthiopicError, formatCodePoint } from "@ethiopic/core";
import { mergeRanges } from "./inspect/tables.js";
import type { FontFamily, FontFormat, FontStyle, WebFontFamily } from "./types.js";

/** CSS `font-display` values. `swap` shows fallback text at once and swaps when the font loads. */
export type FontDisplay = "auto" | "block" | "swap" | "fallback" | "optional";

/** Formats a range list as a CSS `unicode-range` value: `U+1200-139F, U+2D80-2DDF`. */
export function formatUnicodeRange(ranges: readonly CodePointRange[]): string {
  return mergeRanges(ranges)
    .map(({ start, end }) => {
      const first = formatCodePoint(start);
      return start === end ? first : `${first}-${formatCodePoint(end).slice(2)}`;
    })
    .join(", ");
}

/**
 * `unicode-range` for Ethiopic text: the five Ethiopic blocks, plus U+030E COMBINING DOUBLE
 * VERTICAL LINE ABOVE, which Unicode lists as used with Ethiopic (Script_Extensions).
 *
 * A face declared with it is downloaded only when the page shows Ethiopic characters, and
 * Latin text falls through to the next font in the stack: the basis of lazy loading and of
 * mixed Ethiopic–Latin typography.
 */
export const ETHIOPIC_UNICODE_RANGE: string = formatUnicodeRange([
  { start: 0x030e, end: 0x030e },
  ...ETHIOPIC_BLOCKS.map(({ start, end }) => ({ start, end })),
]);

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "math",
  "emoji",
  "fangsong",
]);

/** Escapes text for a double-quoted CSS string. */
export function cssString(text: string): string {
  // Control characters can't appear raw in a CSS string, and `<` is escaped so that
  // `</style>` in a name can't end an inline <style> element when the CSS is server-rendered.
  // eslint-disable-next-line no-control-regex -- control characters are exactly what must be escaped
  const escaped = text.replace(/[\\"<\u0000-\u001f\u007f]/g, (character) => {
    if (character === "\\" || character === '"') return `\\${character}`;
    return `\\${character.charCodeAt(0).toString(16)} `;
  });
  return `"${escaped}"`;
}

/** Quotes a family name for CSS. Generic families (`sans-serif`) stay unquoted, as CSS requires. */
export function quoteFontFamily(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new EthiopicError("INVALID_VALUE", "A font family name can't be empty.");
  }
  return GENERIC_FAMILIES.has(trimmed.toLowerCase()) ? trimmed.toLowerCase() : cssString(trimmed);
}

/**
 * Builds a `font-family` value from names or catalog entries, in order, without duplicates.
 *
 * @example createFontStack(["Noto Sans Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"])
 */
export function createFontStack(
  families: readonly (string | Pick<FontFamily, "family">)[],
): string {
  const seen = new Set<string>();
  const quoted: string[] = [];
  for (const entry of families) {
    const name = typeof entry === "string" ? entry : entry.family;
    const key = name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    quoted.push(quoteFontFamily(name));
  }
  return quoted.join(", ");
}

/** One entry of an `@font-face` `src` list. */
export type FontFaceSource =
  { readonly url: string; readonly format?: FontFormat } | { readonly local: string };

/** The descriptors of one `@font-face` rule. */
export interface FontFaceRule {
  readonly family: string;
  /** Tried in order; put WOFF2 first. */
  readonly sources: readonly FontFaceSource[];
  readonly style?: FontStyle;
  /** One weight, or the `[min, max]` range of a variable font. */
  readonly weight?: number | readonly [number, number];
  /** Width range in percent, from a variable font's `wdth` axis: `[62.5, 100]`. */
  readonly stretch?: readonly [number, number];
  /** Default `swap`. */
  readonly display?: FontDisplay;
  /** A `unicode-range` value, or `false` to leave it out. Default: none. */
  readonly unicodeRange?: string | false;
}

/**
 * Formats a `src` list (the value of the `src` descriptor, or the source argument of the
 * `FontFace` constructor). Every string is escaped.
 */
export function formatFontFaceSources(
  sources: readonly FontFaceSource[],
  separator = ", ",
): string {
  return sources
    .map((source) => {
      if ("local" in source) return `local(${cssString(source.local)})`;
      if (source.url.trim().length === 0) {
        throw new EthiopicError("INVALID_VALUE", "A font source URL can't be empty.");
      }
      const format = source.format ? ` format(${cssString(source.format)})` : "";
      return `url(${cssString(source.url)})${format}`;
    })
    .join(separator);
}

/** Formats a weight descriptor: `400`, or `100 900` for a range. */
export function formatWeight(weight: FontFaceRule["weight"]): string | undefined {
  if (weight === undefined) return undefined;
  return typeof weight === "number"
    ? String(checkWeight(weight))
    : `${checkWeight(weight[0])} ${checkWeight(weight[1])}`;
}

function checkWeight(weight: number): number {
  if (!Number.isFinite(weight) || weight < 1 || weight > 1000) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `A font weight must be from 1 to 1000, got ${weight}.`,
    );
  }
  return weight;
}

/**
 * Generates one `@font-face` rule. Every string is escaped, so names and URLs from
 * configuration can't break out of the rule.
 */
export function createFontFaceCss(rule: FontFaceRule): string {
  if (rule.sources.length === 0) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `@font-face for "${rule.family}" needs at least one source.`,
    );
  }
  const src = formatFontFaceSources(rule.sources, ",\n    ");
  const weight = formatWeight(rule.weight);

  const lines = [
    `  font-family: ${quoteFontFamily(rule.family)};`,
    `  font-style: ${rule.style ?? "normal"};`,
    weight === undefined ? undefined : `  font-weight: ${weight};`,
    rule.stretch ? `  font-stretch: ${rule.stretch[0]}% ${rule.stretch[1]}%;` : undefined,
    `  font-display: ${rule.display ?? "swap"};`,
    `  src: ${src};`,
    rule.unicodeRange ? `  unicode-range: ${rule.unicodeRange};` : undefined,
  ].filter((line): line is string => line !== undefined);
  return `@font-face {\n${lines.join("\n")}\n}`;
}

/** A self-hosted file of a catalog font. */
export interface SelfHostedFile {
  readonly url: string;
  readonly format?: FontFormat;
  readonly style?: FontStyle;
}

export interface FontFacesOptions {
  /** Your copies of the font's files, one per style. */
  readonly files: readonly SelfHostedFile[];
  /** Family name to declare. Default: the catalog family name. */
  readonly family?: string;
  readonly display?: FontDisplay;
  /** `"ethiopic"` (default) for {@link ETHIOPIC_UNICODE_RANGE}, a custom range, or `false`. */
  readonly unicodeRange?: "ethiopic" | string | false;
}

/**
 * Generates `@font-face` rules for self-hosted copies of a catalog font, filling in its weight
 * range, width range and styles from the catalog.
 *
 * Self-hosting requires a licence that allows redistribution (`canSelfHost`). Subsets and
 * format conversions are Modified Versions under the OFL (OFL-FAQ 2.5). For a font with
 * Reserved Font Names (`license.reservedFontNames`), either serve the authors' own web fonts
 * (`source.release.webFonts`) or rename your modified files, in the font and in `family`.
 */
export function createFontFaces(font: WebFontFamily, options: FontFacesOptions): string {
  return createFontFaceRules(font, options).map(createFontFaceCss).join("\n\n");
}

/** The rules {@link createFontFaces} generates, as data (for `FontFace` or a CSS-in-JS tool). */
export function createFontFaceRules(
  font: WebFontFamily,
  options: FontFacesOptions,
): FontFaceRule[] {
  const weightAxis = font.axes.find((axis) => axis.tag === "wght");
  const widthAxis = font.axes.find((axis) => axis.tag === "wdth");
  const weights = font.weights;
  const weight: FontFaceRule["weight"] = weightAxis
    ? [weightAxis.min, weightAxis.max]
    : weights.length === 1
      ? weights[0]
      : undefined;
  const unicodeRange =
    options.unicodeRange === undefined || options.unicodeRange === "ethiopic"
      ? ETHIOPIC_UNICODE_RANGE
      : options.unicodeRange;

  return options.files.map((file) => ({
    family: options.family ?? font.family,
    sources: [{ url: file.url, format: file.format ?? formatFromUrl(file.url) }],
    style: file.style ?? "normal",
    ...(weight === undefined ? {} : { weight }),
    ...(widthAxis ? { stretch: [widthAxis.min, widthAxis.max] as const } : {}),
    ...(options.display ? { display: options.display } : {}),
    unicodeRange,
  }));
}

/** Guesses the format from a URL's extension; WOFF2 when unknown. */
export function formatFromUrl(url: string): FontFormat {
  const path = url.split(/[?#]/)[0]?.toLowerCase() ?? "";
  if (path.endsWith(".woff")) return "woff";
  if (path.endsWith(".ttf")) return "truetype";
  if (path.endsWith(".otf")) return "opentype";
  return "woff2";
}

/** Attributes for a `<link rel="preload">` element, for a framework or template to render. */
export interface PreloadLink {
  readonly rel: "preload";
  readonly as: "font";
  readonly href: string;
  readonly type: string;
  /** Font preloads must be CORS requests, even for same-origin files, or the browser fetches twice. */
  readonly crossOrigin: "anonymous";
}

const MIME_TYPES: Record<FontFormat, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  truetype: "font/ttf",
  opentype: "font/otf",
};

/**
 * Preload hints for fonts needed for the first paint, such as the Ethiopic face of body text.
 * Preload only what is certain to be used: a preloaded font is downloaded even if no text
 * needs it, which defeats `unicode-range` lazy loading.
 */
export function createPreloadLinks(files: readonly SelfHostedFile[]): PreloadLink[] {
  return files.map((file) => ({
    rel: "preload",
    as: "font",
    href: file.url,
    type: MIME_TYPES[file.format ?? formatFromUrl(file.url)],
    crossOrigin: "anonymous",
  }));
}
