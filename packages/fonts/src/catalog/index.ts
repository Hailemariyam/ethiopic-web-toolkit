import type { Registry } from "@ethiopic/core";
import { createRegistry, EthiopicError } from "@ethiopic/core";
import { hasFullEthiopicCoverage } from "../coverage.js";
import type {
  FontCategory,
  FontDistribution,
  FontFamily,
  FontFormat,
  FontStyle,
  VariableAxis,
  WebFontFamily,
} from "../types.js";
import { validateFontFamily } from "../validate.js";
import type { CuratedFamily } from "./families.js";
import { CURATED_FAMILIES } from "./families.js";
import type { FamilyMeasurement } from "./measurements.generated.js";
import { MEASUREMENTS } from "./measurements.generated.js";
import { SYSTEM_FAMILIES } from "./system.js";

/** The CSS keyword weights (100, 200 … 900) inside an axis range. */
function weightSteps(axis: VariableAxis): number[] {
  const steps: number[] = [];
  for (let weight = 100; weight <= 900; weight += 100) {
    if (weight >= axis.min && weight <= axis.max) steps.push(weight);
  }
  return steps;
}

/** Adds file hashes and the subset comparison to the curated Fontsource entry. */
function withFontsourceMeasurement(
  curated: CuratedFamily,
  measured: FamilyMeasurement,
): FontDistribution {
  const fontsource = curated.distribution.fontsource;
  const result = measured.fontsource;
  if (!fontsource || !result) return curated.distribution;
  const { files: measuredFiles, ...comparison } = result;
  return {
    ...curated.distribution,
    fontsource: {
      ...fontsource,
      files: fontsource.files.map((file) => {
        const match = measuredFiles.find((entry) => entry.path === file.path);
        return match ? { ...file, sha256: match.sha256, bytes: match.bytes } : file;
      }),
      measured: comparison,
    },
  };
}

/** Joins curated data with what was measured from the files. */
function buildWebFamily(curated: CuratedFamily, measured: FamilyMeasurement): WebFontFamily {
  const files = measured.files.map((file) => ({
    name: file.name,
    url: file.url,
    sha256: file.sha256,
    bytes: file.bytes,
    format: file.format,
    version: file.version,
    style: file.style,
    weightClass: file.weightClass,
    axes: file.axes,
    familyName: file.familyName,
    monospace: file.monospace,
    codePointCount: file.codePointCount,
  }));
  const axes = files[0]?.axes ?? [];
  const weightAxis = axes.find((axis) => axis.tag === "wght");
  const weights = weightAxis
    ? weightSteps(weightAxis)
    : [...new Set(files.map((file) => file.weightClass))].sort((a, b) => a - b);
  const styles = [...new Set(files.map((file) => file.style))].sort() as FontStyle[];
  const formats = new Set<FontFormat>(files.map((file) => file.format));
  if (curated.distribution.googleFonts || curated.distribution.fontsource) formats.add("woff2");
  const distribution = withFontsourceMeasurement(curated, measured);

  return Object.freeze({
    kind: "web",
    id: curated.id,
    family: curated.family,
    category: curated.category,
    designers: curated.designers,
    description: curated.description,
    styles,
    weights,
    axes,
    formats: [...formats],
    license: curated.license,
    source: curated.source,
    distribution,
    files,
    coverage: measured.coverage,
    languages: measured.languages,
    basicLatin: measured.basicLatin,
    verification: curated.verification,
  });
}

/** The built-in web font families, with measured metadata. */
export const WEB_FONT_FAMILIES: readonly WebFontFamily[] = Object.freeze(
  CURATED_FAMILIES.map((curated) => {
    const measured = MEASUREMENTS[curated.id];
    if (!measured) throw new Error(`No measurements for ${curated.id}: run the measure script.`);
    return buildWebFamily(curated, measured);
  }),
);

/** Every built-in family: web fonts, then system fonts. */
export const FONT_FAMILIES: readonly FontFamily[] = Object.freeze([
  ...WEB_FONT_FAMILIES,
  ...SYSTEM_FAMILIES,
]);

/** Criteria for {@link findFonts}. Every given criterion must match. */
export interface FontQuery {
  readonly kind?: FontFamily["kind"];
  readonly category?: FontCategory;
  /** A language id (`am`, `ti`, `tig`, `byn`): the font covers all its base letters. */
  readonly language?: string;
  readonly style?: FontStyle;
  /** The font offers this weight (exactly, or inside its weight axis). */
  readonly weight?: number;
  /** Only variable (true) or only static (false) fonts. */
  readonly variable?: boolean;
  /** Only fonts whose licence allows self-hosting. */
  readonly selfHostable?: boolean;
  /** Only fonts that cover every assigned Ethiopic code point. */
  readonly fullCoverage?: boolean;
}

function offersWeight(font: WebFontFamily, weight: number): boolean {
  const axis = font.axes.find((entry) => entry.tag === "wght");
  return axis ? weight >= axis.min && weight <= axis.max : font.weights.includes(weight);
}

function matches(font: FontFamily, query: FontQuery): boolean {
  if (query.kind && font.kind !== query.kind) return false;
  if (query.selfHostable !== undefined && font.license.terms.redistribute !== query.selfHostable) {
    return false;
  }
  if (font.kind === "system") {
    // System fonts carry no measured data, so they can only match the criteria above.
    return (
      query.category === undefined &&
      query.language === undefined &&
      query.style === undefined &&
      query.weight === undefined &&
      query.variable === undefined &&
      query.fullCoverage === undefined
    );
  }
  if (query.category && font.category !== query.category) return false;
  if (query.language && !font.languages?.includes(query.language)) return false;
  if (query.style && !font.styles.includes(query.style)) return false;
  if (query.weight !== undefined && !offersWeight(font, query.weight)) return false;
  if (query.variable !== undefined && font.axes.length > 0 !== query.variable) return false;
  if (query.fullCoverage !== undefined) {
    const full = font.coverage ? hasFullEthiopicCoverage(font.coverage) : false;
    if (full !== query.fullCoverage) return false;
  }
  return true;
}

/** Filters fonts by the query, keeping their order. */
export function findFonts(fonts: Iterable<FontFamily>, query: FontQuery = {}): FontFamily[] {
  return [...fonts].filter((font) => matches(font, query));
}

/** A font registry with queries. */
export interface FontCatalog extends Registry<FontFamily> {
  find(query?: FontQuery): FontFamily[];
  /** Like `getOrThrow`, but only for web fonts. */
  getWebFont(id: string): WebFontFamily;
}

export interface FontCatalogOptions {
  /** Start with {@link FONT_FAMILIES}. Default true. */
  readonly builtIns?: boolean;
  readonly onListenerError?: (error: unknown) => void;
}

/**
 * Creates a font catalog. Custom families (for example a font your organization licensed)
 * are validated when registered; measure them with `inspectFont` and
 * `measureEthiopicCoverage` to fill in `coverage`.
 */
export function createFontCatalog(options: FontCatalogOptions = {}): FontCatalog {
  const registry = createRegistry<FontFamily>({
    kind: "font family",
    validate: validateFontFamily,
    items: options.builtIns === false ? [] : FONT_FAMILIES,
    ...(options.onListenerError ? { onListenerError: options.onListenerError } : {}),
  });
  return Object.assign(registry, {
    find: (query?: FontQuery) => findFonts(registry.list(), query),
    getWebFont(id: string): WebFontFamily {
      const font = registry.getOrThrow(id);
      if (font.kind !== "web") {
        throw new EthiopicError(
          "INVALID_VALUE",
          `${font.family} is a system font: it has no files to load.`,
        );
      }
      return font;
    },
  });
}

let defaultCatalog: FontCatalog | undefined;

/** The shared font catalog, holding the built-in families. */
export function getFontCatalog(): FontCatalog {
  defaultCatalog ??= createFontCatalog();
  return defaultCatalog;
}
