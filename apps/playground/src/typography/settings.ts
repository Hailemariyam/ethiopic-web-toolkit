import type { WebFontFamily } from "@ethiopic/fonts";
import { WEB_FONT_FAMILIES } from "@ethiopic/fonts";
import type {
  EmphasisStyle,
  ResolvedScript,
  ResolvedTypography,
  Script,
  ScriptOptions,
  TextAlign,
  TypographyOptions,
  WordBreak,
} from "@ethiopic/typography";
import { createTypography } from "@ethiopic/typography";

/** What the controls set for one script. Spacing is in em. */
export interface ScriptSettings {
  fontId: string;
  weight: number;
  lineHeight: number;
  headingLineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  emphasis: EmphasisStyle;
  wordBreak: WordBreak;
}

export interface Settings {
  preset: string;
  ethiopic: ScriptSettings;
  latin: ScriptSettings;
  base: number;
  ratio: number;
  titleAlign: "start" | "center";
  textAlign: Extract<TextAlign, "start" | "justify">;
}

export const SCRIPTS: readonly Script[] = ["ethiopic", "latin"];

/** Common modular scale ratios, by their musical interval names. */
export const RATIOS: readonly { value: number; label: string }[] = [
  { value: 1.067, label: "1.067 (minor second)" },
  { value: 1.125, label: "1.125 (major second)" },
  { value: 1.2, label: "1.2 (minor third)" },
  { value: 1.25, label: "1.25 (major third)" },
  { value: 1.333, label: "1.333 (perfect fourth)" },
  { value: 1.414, label: "1.414 (augmented fourth)" },
  { value: 1.5, label: "1.5 (perfect fifth)" },
];

/** The catalog web font with this family name. */
export function fontByFamily(family: string): WebFontFamily | undefined {
  return WEB_FONT_FAMILIES.find((font) => font.family === family);
}

export function fontById(id: string): WebFontFamily {
  const font = WEB_FONT_FAMILIES.find((entry) => entry.id === id);
  if (!font) throw new Error(`No web font "${id}" in the catalog.`);
  return font;
}

/** Spacing CSS (`normal`, `0.02em`) as a number of em. */
export function emValue(css: string): number {
  return css === "normal" ? 0 : Number.parseFloat(css);
}

function scriptSettings(script: ResolvedScript): ScriptSettings {
  const font = fontByFamily(script.family);
  if (!font) throw new Error(`Presets must use catalog fonts; "${script.family}" isn't one.`);
  return {
    fontId: font.id,
    weight: script.weight,
    lineHeight: script.lineHeight,
    headingLineHeight: script.headings.lineHeight,
    letterSpacing: emValue(script.letterSpacing),
    wordSpacing: emValue(script.wordSpacing),
    emphasis: script.emphasis,
    wordBreak: script.wordBreak,
  };
}

/** The control values for a resolved configuration. */
export function settingsFromConfig(config: ResolvedTypography): Settings {
  return {
    preset: config.preset,
    ethiopic: scriptSettings(config.ethiopic),
    latin: scriptSettings(config.latin),
    base: config.fontSize.base,
    ratio: config.fontSize.ratio,
    titleAlign: config.titleAlign,
    textAlign: config.textAlign === "justify" ? "justify" : "start",
  };
}

/** The control values a preset starts with. */
export function presetSettings(preset: string): Settings {
  return settingsFromConfig(createTypography({ preset }).config);
}

function scriptOptions(settings: ScriptSettings): ScriptOptions {
  return {
    family: fontById(settings.fontId).family,
    weight: settings.weight,
    lineHeight: settings.lineHeight,
    letterSpacing: settings.letterSpacing,
    wordSpacing: settings.wordSpacing,
    emphasis: settings.emphasis,
    wordBreak: settings.wordBreak,
    headings: { lineHeight: settings.headingLineHeight },
  };
}

/** Options for `createTypography` that reproduce the control values exactly. */
export function toOptions(settings: Settings): TypographyOptions {
  return {
    preset: settings.preset,
    ethiopic: scriptOptions(settings.ethiopic),
    latin: scriptOptions(settings.latin),
    fontSize: { base: settings.base, ratio: settings.ratio },
    headings: { titleAlign: settings.titleAlign },
    textAlign: settings.textAlign,
  };
}

type Plain = { [key: string]: Plain } | string | number | boolean;

/** The parts of `options` that differ from `base`, or undefined when nothing does. */
function difference(options: Plain, base: Plain): Plain | undefined {
  if (typeof options !== "object" || typeof base !== "object") {
    return options === base ? undefined : options;
  }
  const result: Record<string, Plain> = {};
  for (const [key, value] of Object.entries(options)) {
    const changed = base[key] === undefined ? value : difference(value, base[key]);
    if (changed !== undefined) result[key] = changed;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * The shortest options that give the same result as `settings`: the preset, and only what
 * differs from it.
 */
export function minimalOptions(settings: Settings): TypographyOptions {
  const changes = difference(
    toOptions(settings) as unknown as Plain,
    toOptions(presetSettings(settings.preset)) as unknown as Plain,
  ) as Record<string, Plain> | undefined;
  return { ...changes, preset: settings.preset } as TypographyOptions;
}

function formatValue(value: Plain, indent: string): string {
  if (typeof value !== "object") return JSON.stringify(value);
  const entries = Object.entries(value);
  const inner = `${indent}  `;
  const lines = entries.map(([key, entry]) => `${inner}${key}: ${formatValue(entry, inner)},`);
  // Short objects fit on one line.
  const oneLine = `{ ${entries.map(([key, entry]) => `${key}: ${formatValue(entry, inner)}`).join(", ")} }`;
  return oneLine.length <= 60 && !oneLine.includes("\n")
    ? oneLine
    : `{\n${lines.join("\n")}\n${indent}}`;
}

/** JavaScript that creates this typography and its stylesheet. */
export function createSnippet(settings: Settings): string {
  const { preset, ...rest } = minimalOptions(settings);
  const options = { preset, ...rest } as unknown as Plain;
  return [
    'import { createTypography } from "@ethiopic/typography";',
    "",
    `const typography = createTypography(${formatValue(options, "")});`,
    "",
    "// A stylesheet to serve or inline in a <style> element:",
    "const css = typography.toStylesheet();",
  ].join("\n");
}
