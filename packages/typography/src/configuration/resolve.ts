import type { FontCategory, FontFamily, WebFontFamily } from "@ethiopic/fonts";
import { EthiopicError, isPlainObject } from "@ethiopic/core";
import { getFontCatalog } from "@ethiopic/fonts";

import { formatSpacing, formatUnderline } from "../tokens/lengths.js";
import { createFontSizeScale, HEADING_LEVELS, HEADING_STEPS } from "../tokens/scale.js";
import type {
  GenericFamily,
  HeadingLevel,
  PresetOptions,
  ResolvedScript,
  ResolvedTypography,
  Script,
  ScriptOptions,
  TypographyOptions,
} from "../types.js";
import { uniqueTags } from "./languages.js";
import { SCRIPT_VALUE_KEYS } from "./validate.js";

const SCRIPTS: readonly Script[] = ["ethiopic", "latin"];

// Keys that would reach Object.prototype through assignment; options may come from JSON.
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Deep merge of plain objects; arrays and other values in `patch` replace those in `base`. */
export function mergeOptions<T>(base: T, patch: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(patch))
    return (patch === undefined ? base : patch) as T;
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || UNSAFE_KEYS.has(key)) continue;
    result[key] = mergeOptions(result[key], value);
  }
  return result as T;
}

const CATEGORY_GENERIC: Partial<Record<FontCategory, GenericFamily>> = {
  "sans-serif": "sans-serif",
  serif: "serif",
  traditional: "serif",
  monospace: "monospace",
  handwriting: "cursive",
};

/**
 * Finds a family in the shared font catalog by its name or its Fontsource name
 * ("Noto Sans Ethiopic Variable"), ignoring case.
 */
export function findCatalogFont(family: string): FontFamily | undefined {
  const key = family.trim().toLowerCase();
  return getFontCatalog()
    .list()
    .find(
      (font) =>
        font.family.toLowerCase() === key ||
        (font.kind === "web" && font.distribution?.fontsource?.family.toLowerCase() === key),
    );
}

/**
 * Moves the top-level per-script values (`lineHeight: { ethiopic: 1.8 }`) into the script blocks
 * and, when a block names a catalog family without a generic one, adds the catalog's.
 */
export function normalizeLayer(options: PresetOptions): PresetOptions {
  const scripts: Record<Script, ScriptOptions> = {
    ethiopic: { ...options.ethiopic },
    latin: { ...options.latin },
  };
  for (const key of SCRIPT_VALUE_KEYS) {
    const value = options[key];
    if (value === undefined) continue;
    for (const script of SCRIPTS) {
      const entry = isPlainObject(value)
        ? (value as Partial<Record<Script, unknown>>)[script]
        : value;
      if (entry !== undefined) scripts[script] = { ...scripts[script], [key]: entry };
    }
  }
  for (const script of SCRIPTS) {
    const block = scripts[script];
    if (block.family !== undefined && block.generic === undefined) {
      const font = findCatalogFont(block.family);
      const generic = font?.kind === "web" ? CATEGORY_GENERIC[font.category] : undefined;
      if (generic) scripts[script] = { ...block, generic };
    }
  }
  const { lineHeight: _l, letterSpacing: _s, wordSpacing: _w, ...rest } = options;
  return { ...rest, ethiopic: scripts.ethiopic, latin: scripts.latin };
}

function resolveScript(options: ScriptOptions): ResolvedScript {
  // Every key is present: the defaults fill in what neither the preset nor the caller set.
  const value = options as Required<ScriptOptions>;
  return {
    family: value.family.trim(),
    fallbacks: value.fallbacks.map((name) => name.trim()),
    generic: value.generic,
    weight: value.weight,
    boldWeight: value.boldWeight,
    lineHeight: value.lineHeight,
    letterSpacing: formatSpacing(value.letterSpacing),
    wordSpacing: formatSpacing(value.wordSpacing),
    wordBreak: value.wordBreak,
    emphasis: value.emphasis,
    synthesis: {
      weight: value.synthesis.weight !== false,
      style: value.synthesis.style !== false,
    },
    underline: {
      thickness: formatUnderline(value.underline.thickness ?? "auto"),
      offset: formatUnderline(value.underline.offset ?? "auto"),
    },
    headings: {
      weight: value.headings.weight ?? value.boldWeight,
      lineHeight: value.headings.lineHeight ?? value.lineHeight,
    },
  };
}

// Configurations made here, from validated options. CSS is generated only from these, so a
// hand-made object can't put unchecked text into a stylesheet (SRS §15.4).
const RESOLVED = new WeakSet<object>();

/**
 * Resolves layers of options, later layers winning, into a complete configuration. The first
 * layer must give every value (the default preset options do).
 */
export function resolveTypography(
  presetId: string,
  layers: readonly PresetOptions[],
  languages: readonly string[],
): ResolvedTypography {
  const merged = layers
    .map(normalizeLayer)
    .reduce<PresetOptions>((result, layer) => mergeOptions(result, layer), {});
  const fontSize = merged.fontSize as Required<NonNullable<TypographyOptions["fontSize"]>>;
  const steps = createFontSizeScale(fontSize.base, fontSize.ratio);
  const headings = Object.fromEntries(
    HEADING_LEVELS.map((level) => [level, steps[HEADING_STEPS[level]]]),
  ) as Record<HeadingLevel, string>;

  const config: ResolvedTypography = deepFreeze({
    preset: presetId,
    ethiopic: resolveScript(merged.ethiopic as ScriptOptions),
    latin: resolveScript(merged.latin as ScriptOptions),
    fontSize: { base: fontSize.base, ratio: fontSize.ratio, steps, headings },
    titleAlign: merged.headings?.titleAlign ?? "start",
    textAlign: merged.textAlign ?? "start",
    measure: merged.measure,
    tabularNumbers: merged.tabularNumbers ?? "none",
    kerning: merged.kerning ?? "auto",
    languages: uniqueTags(languages),
  });
  RESOLVED.add(config);
  return config;
}

/** Throws unless `config` came from `createTypography` (or `resolveTypography`). */
export function assertResolved(config: ResolvedTypography): void {
  if (typeof config !== "object" || config === null || !RESOLVED.has(config)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      "Pass a typography configuration made by createTypography(); CSS is only generated from validated settings.",
    );
  }
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    for (const entry of Object.values(value)) deepFreeze(entry);
    Object.freeze(value);
  }
  return value;
}

/**
 * Notes about a configuration that is valid but may not render as intended: weights a catalog
 * font doesn't have, and justified text.
 */
export function typographyWarnings(config: ResolvedTypography): string[] {
  const warnings: string[] = [];
  for (const script of SCRIPTS) {
    const settings = config[script];
    const font = findCatalogFont(settings.family);
    if (font?.kind !== "web") continue;
    warnings.push(...weightWarnings(script, settings, font));
  }
  if (config.textAlign === "justify") {
    warnings.push(
      "Justified text leaves uneven gaps between words; WCAG 2.2 SC 1.4.8 (AAA) asks for a way to read text unjustified, and ELReq §3.3.6 notes that typesetting software justifies text with Ethiopic wordspace (፡) poorly.",
    );
  }
  return [...new Set(warnings)];
}

function weightWarnings(script: Script, settings: ResolvedScript, font: WebFontFamily): string[] {
  const axis = font.axes.find((entry) => entry.tag === "wght");
  const available = (weight: number) =>
    axis ? weight >= axis.min && weight <= axis.max : font.weights.includes(weight);
  const used = new Set([settings.weight, settings.boldWeight, settings.headings.weight]);
  return [...used]
    .filter((weight) => !available(weight))
    .map((weight) =>
      settings.synthesis.weight || weight < 600
        ? `${font.family} has no weight ${weight}: browsers will use the nearest weight${weight >= 600 ? " or fake bold" : ""} for ${script} text.`
        : `${font.family} has no weight ${weight} and weight synthesis is off: ${script} bold text will use the nearest weight.`,
    );
}
