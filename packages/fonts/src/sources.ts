import { EthiopicError } from "@ethiopic/core";
import type { FontDisplay } from "./css.js";
import type { FontStyle, FontsourceFile, WebFontFamily } from "./types.js";

export interface GoogleFontsOptions {
  readonly display?: FontDisplay;
  /** Restrict to these styles. Default: every style the family has. */
  readonly styles?: readonly FontStyle[];
  /**
   * Ask Google Fonts for a file containing only these characters: small, good for a heading
   * or logo. Leave out for running text.
   */
  readonly text?: string;
}

const GOOGLE_FONTS_CSS = "https://fonts.googleapis.com/css2";

/**
 * Builds a Google Fonts CSS2 API URL that loads the given catalog families with their whole
 * weight range. Put it in a `<link rel="stylesheet">`.
 *
 * This is a third-party request: visitors' browsers contact Google's servers, which receive
 * their IP addresses. Self-host (see `createFontFaces`) where that matters, such as for
 * government services, or where the Content Security Policy doesn't allow it.
 *
 * @throws EthiopicError (`INVALID_VALUE`) for a family Google Fonts doesn't serve.
 */
export function createGoogleFontsUrl(
  fonts: readonly WebFontFamily[],
  options: GoogleFontsOptions = {},
): string {
  const parts = fonts.map((font) => {
    const family = font.distribution?.googleFonts?.family;
    if (!family) {
      throw new EthiopicError("INVALID_VALUE", `${font.family} isn't served by Google Fonts.`);
    }
    return `family=${encodeURIComponent(family).replace(/%20/g, "+")}${axisSpec(font, options.styles)}`;
  });
  parts.push(`display=${options.display ?? "swap"}`);
  if (options.text) parts.push(`text=${encodeURIComponent(options.text)}`);
  return `${GOOGLE_FONTS_CSS}?${parts.join("&")}`;
}

/** The CSS2 API axis list: `:wght@100..900` or `:ital,wght@0,400..700;1,400..700`. */
function axisSpec(font: WebFontFamily, onlyStyles?: readonly FontStyle[]): string {
  const styles = font.styles.filter((style) => !onlyStyles || onlyStyles.includes(style));
  const axis = font.axes.find((entry) => entry.tag === "wght");
  // The CSS2 API documentation requires tuples sorted numerically: upright before italic.
  const weights = axis
    ? [`${axis.min}..${axis.max}`]
    : [...font.weights].sort((a, b) => a - b).map(String);
  const hasItalic = styles.includes("italic");
  if (!axis && font.weights.length === 1 && font.weights[0] === 400 && !hasItalic) return "";
  if (!hasItalic) return `:wght@${weights.join(";")}`;
  const ital = [...new Set(styles.map((style) => (style === "italic" ? 1 : 0)))].sort();
  const tuples = ital.flatMap((value) => weights.map((weight) => `${value},${weight}`));
  return `:ital,wght@${tuples.join(";")}`;
}

/** Import specifiers for self-hosting a catalog font from its Fontsource npm package. */
export interface FontsourceImports {
  readonly package: string;
  /** The family name Fontsource's CSS declares. */
  readonly family: string;
  /** Specifiers of WOFF2 files for a bundler to emit (`import url from "…?url"` in Vite). */
  readonly files: readonly (FontsourceFile & { readonly specifier: string })[];
}

/**
 * Where to import a catalog font's files from its Fontsource package, for self-hosting
 * through a bundler. Returns `undefined` for families Fontsource doesn't publish.
 */
export function getFontsourceImports(font: WebFontFamily): FontsourceImports | undefined {
  const fontsource = font.distribution?.fontsource;
  if (!fontsource) return undefined;
  return {
    package: fontsource.package,
    family: fontsource.family,
    files: fontsource.files.map((file) => ({
      ...file,
      specifier: `${fontsource.package}/${file.path}`,
    })),
  };
}
