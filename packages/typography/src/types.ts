/**
 * The two script contexts typography is configured for. `latin` settings apply to all text that
 * isn't in an Ethiopic-script language, which in practice is mostly English and other Latin-script
 * languages (SRS §9.3).
 */
export type Script = "ethiopic" | "latin";

/** CSS generic font families that may end or appear in a font stack. */
export type GenericFamily =
  | "serif"
  | "sans-serif"
  | "monospace"
  | "cursive"
  | "fantasy"
  | "system-ui"
  | "ui-serif"
  | "ui-sans-serif"
  | "ui-monospace"
  | "ui-rounded";

/**
 * A spacing length: a number means em (`0.02` → `0.02em`); a string is a CSS length in em, rem,
 * px, ch or ex, or `normal`. Zero is written `normal`.
 */
export type SpacingValue = number | string;

/**
 * How `<em>` is shown. `italic` is the browser default. Few Ethiopic fonts have italics, so
 * browsers slant the upright letters instead; ELReq §2.7.1 records underlining as the practice
 * established in 20th-century Ethiopic print, with italics still experimental.
 */
export type EmphasisStyle = "italic" | "bold" | "underline";

/** Logical alignments only: `left` and `right` would assume a text direction. */
export type TextAlign = "start" | "end" | "center" | "justify";

/**
 * Where lines may break. `normal` breaks between words; `break-all` also between letters, which
 * CSS Text 3 §5.1 describes as one of Ethiopic's two line-breaking styles (and ELReq §3.2 as the
 * classical practice).
 */
export type WordBreak = "normal" | "break-all";

/** Heading settings for one script. Sizes are shared; see {@link FontSizeOptions}. */
export interface HeadingOptions {
  /** Weight of h1–h6, 1–1000. */
  readonly weight?: number;
  /** Unitless line height of h1–h6, 1–3. */
  readonly lineHeight?: number;
}

/** Settings for text in one script. */
export interface ScriptOptions {
  /** Primary font family, as `@font-face` or the system names it. */
  readonly family?: string;
  /** Families to try after `family`, before the other script's fonts. */
  readonly fallbacks?: readonly string[];
  /**
   * The generic family that ends the stack. Default: from the fonts catalog when `family` is in
   * it (a serif font gets `serif`), otherwise the preset's.
   */
  readonly generic?: GenericFamily;
  /** Body text weight, 1–1000. */
  readonly weight?: number;
  /** Weight of `<b>` and `<strong>`, 1–1000. */
  readonly boldWeight?: number;
  /** Unitless body line height, 1–3. */
  readonly lineHeight?: number;
  readonly letterSpacing?: SpacingValue;
  /**
   * Extra space between words. Browsers apply it to spaces; Chrome doesn't apply it to U+1361
   * ETHIOPIC WORDSPACE (፡), although CSS Text 3 §7.1 counts it as a word separator.
   */
  readonly wordSpacing?: SpacingValue;
  readonly wordBreak?: WordBreak;
  readonly emphasis?: EmphasisStyle;
  /**
   * Whether the browser may fake bold or italic when the font has no such style. Turn `style`
   * off to keep Ethiopic text upright where a font has no italic.
   */
  readonly synthesis?: { readonly weight?: boolean; readonly style?: boolean };
  /** Underline of links, `<u>` and `<ins>`: a length, or `auto`; thickness also `from-font`. */
  readonly underline?: { readonly thickness?: SpacingValue; readonly offset?: SpacingValue };
  readonly headings?: HeadingOptions;
}

/** One value for both scripts, or a value per script. */
export type ScriptValue<T> = T | { readonly ethiopic?: T; readonly latin?: T };

export interface FontSizeOptions {
  /** Body size in rem, 0.5–4. rem keeps the reader's browser font size setting in force. */
  readonly base?: number;
  /** Ratio between steps of the size scale, 1–2 (1.2 is a minor third, 1.25 a major third). */
  readonly ratio?: number;
}

export interface TypographyOptions {
  /** Preset to start from; its values fill in everything not given here. Default `general-web`. */
  readonly preset?: string;
  readonly ethiopic?: ScriptOptions;
  readonly latin?: ScriptOptions;
  /** Body line height for both scripts or per script (SRS §7 Package 4 example). */
  readonly lineHeight?: ScriptValue<number>;
  readonly letterSpacing?: ScriptValue<SpacingValue>;
  readonly wordSpacing?: ScriptValue<SpacingValue>;
  readonly fontSize?: FontSizeOptions;
  readonly headings?: {
    /** Alignment of h1 and h2, the document and chapter titles that ELReq §4.4 notes are usually centered in books. */
    readonly titleAlign?: "start" | "center";
  };
  /** Alignment of paragraphs, list items and quotations. */
  readonly textAlign?: TextAlign;
  /** Line length in `ch` for the `--measure` variable, 20–120. Not applied to any element. */
  readonly measure?: number;
  /** Tabular (fixed-width) digits: nowhere, in tables, or everywhere. */
  readonly tabularNumbers?: "none" | "tables" | "all";
  /** `font-kerning`: `auto` leaves it to the browser. */
  readonly kerning?: "auto" | "normal" | "none";
  /**
   * BCP 47 tags of the languages whose text gets the Ethiopic settings. Default: every language
   * in the core language registry, plus `und-Ethi`.
   */
  readonly languages?: readonly string[];
}

/** A preset's options: everything but the preset itself and the language list. */
export type PresetOptions = Omit<TypographyOptions, "preset" | "languages">;

/** A named starting point for typography (SRS §9.2). */
export interface TypographyPreset {
  /** Kebab-case id: `government-documents`. */
  readonly id: string;
  readonly name: string;
  /** What kind of site or document it is for. */
  readonly description: string;
  readonly options: PresetOptions;
  /** Why the values are what they are, with sources where there are any. */
  readonly rationale: readonly string[];
}

/** Settings for one script with every value filled in and written as CSS. */
export interface ResolvedScript {
  readonly family: string;
  readonly fallbacks: readonly string[];
  readonly generic: GenericFamily;
  readonly weight: number;
  readonly boldWeight: number;
  readonly lineHeight: number;
  /** CSS value: `normal` or a length. */
  readonly letterSpacing: string;
  readonly wordSpacing: string;
  readonly wordBreak: WordBreak;
  readonly emphasis: EmphasisStyle;
  readonly synthesis: { readonly weight: boolean; readonly style: boolean };
  readonly underline: { readonly thickness: string; readonly offset: string };
  readonly headings: { readonly weight: number; readonly lineHeight: number };
}

export type FontSizeStep = "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
export type HeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/** A complete typography configuration. Frozen. */
export interface ResolvedTypography {
  readonly preset: string;
  readonly ethiopic: ResolvedScript;
  readonly latin: ResolvedScript;
  readonly fontSize: {
    readonly base: number;
    readonly ratio: number;
    /** rem values, such as `1.25rem`. */
    readonly steps: Readonly<Record<FontSizeStep, string>>;
    readonly headings: Readonly<Record<HeadingLevel, string>>;
  };
  readonly titleAlign: "start" | "center";
  readonly textAlign: TextAlign;
  readonly measure: number | undefined;
  readonly tabularNumbers: "none" | "tables" | "all";
  readonly kerning: "auto" | "normal" | "none";
  /** BCP 47 tags as given, without repeats. */
  readonly languages: readonly string[];
}

/** The CSS for one script context, for canvas, SVG or inline styles. */
export interface ScriptStyle {
  readonly script: Script;
  /** The full font stack, as `font-family` takes it. */
  readonly fontFamily: string;
  readonly fontWeight: number;
  readonly fontWeightBold: number;
  readonly lineHeight: number;
  readonly letterSpacing: string;
  readonly wordSpacing: string;
  readonly wordBreak: WordBreak;
}
