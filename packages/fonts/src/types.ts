import type { CodePointRange, EthiopicBlockId } from "@ethiopic/core";

/** SRS §8.1 font categories. */
export type FontCategory =
  "sans-serif" | "serif" | "display" | "decorative" | "traditional" | "handwriting" | "monospace";

export type FontStyle = "normal" | "italic";

/** File formats, named as CSS `format()` names them. */
export type FontFormat = "woff2" | "woff" | "truetype" | "opentype";

/** A variation axis. `wght` maps to `font-weight`, `wdth` (percent) to `font-stretch`. */
export interface VariableAxis {
  readonly tag: string;
  readonly min: number;
  readonly default: number;
  readonly max: number;
}

/**
 * What a licence allows, for SRS §8.4's distinctions. A font is self-hostable only when
 * `redistribute` is true.
 */
export interface LicenseTerms {
  /** The font files may be copied and served from your own servers or bundled with an app. */
  readonly redistribute: boolean;
  /** The font may be modified, which includes subsetting and format conversion. */
  readonly modify: boolean;
  /** Copies must keep the copyright notice and licence. */
  readonly attribution: boolean;
  /** Use beyond what the licence grants needs separate permission from the rights holder. */
  readonly permissionRequired: boolean;
}

export interface FontLicense {
  /** SPDX identifier (`OFL-1.1`) or a `LicenseRef-` id for licences SPDX doesn't list. */
  readonly id: string;
  readonly name: string;
  readonly url: string;
  /** The copyright notice, as the font's licence file states it. */
  readonly copyright: string;
  /**
   * OFL Reserved Font Names. A modified version (a subset counts) may not use them in its
   * name without the rights holder's permission.
   */
  readonly reservedFontNames: readonly string[];
  readonly terms: LicenseTerms;
}

/** Where a font comes from. */
export interface FontSource {
  /** The project that develops the font. */
  readonly repository: string;
  /** The upstream release the measured files come from, when known. */
  readonly release?: FontRelease;
}

/** A release package published by the font's authors. */
export interface FontRelease {
  readonly version: string;
  readonly url: string;
  /** SHA-256 of the package, when it was downloaded and checked. */
  readonly sha256?: string;
  /**
   * Paths, inside the package, of web font files the authors made themselves. These are
   * Original Versions, so they may be self-hosted under a Reserved Font Name, unlike
   * subsets or conversions made by anyone else (OFL-FAQ 2.5–2.8).
   */
  readonly webFonts?: readonly string[];
}

/** Ways to get the font files into an application. */
export interface FontDistribution {
  /** Google Fonts serves the family: the CSS2 API can load it (a third-party request). */
  readonly googleFonts?: { readonly family: string };
  /** Fontsource publishes the family on npm, for self-hosting through a bundler. */
  readonly fontsource?: {
    readonly package: string;
    /** The version whose file layout was checked. */
    readonly version: string;
    /** Family name in Fontsource's CSS ("… Variable" for variable fonts). */
    readonly family: string;
    /** WOFF2 files inside the package, per Unicode subset and style. */
    readonly files: readonly FontsourceFile[];
    /** How the subsets compare with the original files, when measured. */
    readonly measured?: FontsourceMeasurement;
  };
}

export interface FontsourceFile {
  readonly subset: "ethiopic" | "latin" | "latin-ext";
  readonly style: FontStyle;
  /** Path inside the package: `files/menbere-ethiopic-wght-normal.woff2`. */
  readonly path: string;
  /** SHA-256 of the measured file, to check an installed package against. */
  readonly sha256?: string;
  readonly bytes?: number;
}

/**
 * The Fontsource files are subsets of the originals: together, do they keep what the original
 * has? Subsets are Modified Versions under the OFL even when nothing is lost (OFL-FAQ 2.5).
 */
export interface FontsourceMeasurement {
  /** Assigned Ethiopic code points the subsets cover, in every style. */
  readonly ethiopicCovered: number;
  /** Ethiopic code points the original maps that no subset has. */
  readonly droppedEthiopic: number;
  /** Other code points the original maps that no subset has. */
  readonly droppedOther: number;
  /** Every subset keeps the original's family name, version, copyright and licence URL. */
  readonly metadataIntact: boolean;
}

/** Ethiopic coverage of one Unicode block. */
export interface BlockCoverage {
  readonly block: EthiopicBlockId;
  /** Assigned code points of the block that the font maps to a glyph. */
  readonly covered: number;
  /** Assigned code points in the block. */
  readonly assigned: number;
}

/** How much of Unicode's Ethiopic repertoire a font covers. */
export interface EthiopicCoverage {
  readonly covered: number;
  readonly total: number;
  readonly blocks: readonly BlockCoverage[];
  /** Assigned Ethiopic code points the font lacks, as ranges. Empty for full coverage. */
  readonly missing: readonly CodePointRange[];
  /**
   * Code points inside the Ethiopic blocks that Unicode hasn't assigned but the font maps
   * anyway (glyphs for proposed or private characters). Text using them isn't portable.
   */
  readonly unassignedMapped: number;
}

/** A font file that was measured, and what was read from it. */
export interface MeasuredFontFile {
  readonly name: string;
  /** Pinned download URL (google/fonts at a commit). */
  readonly url: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly format: FontFormat;
  /** The font's own version string (name ID 5). */
  readonly version: string;
  readonly style: FontStyle;
  /** OS/2 weight class of the default instance. */
  readonly weightClass: number;
  readonly axes: readonly VariableAxis[];
  /** Family name the file declares (name ID 16, else 1). */
  readonly familyName: string;
  /** Whether the file is marked fixed pitch. */
  readonly monospace: boolean;
  /** Number of code points the file maps, in all scripts. */
  readonly codePointCount: number;
}

export interface Verification {
  /** ISO date the metadata was last checked against its references. */
  readonly checkedAt: string;
  readonly references: readonly string[];
}

/** A web font: files you load with `@font-face`. */
export interface WebFontFamily {
  readonly kind: "web";
  /** Kebab-case id: `noto-sans-ethiopic`. */
  readonly id: string;
  /** Family name, as the font files name it. */
  readonly family: string;
  readonly category: FontCategory;
  readonly designers: readonly string[];
  readonly description: string;
  readonly styles: readonly FontStyle[];
  /** Weights available at the CSS keyword steps (100–900). A static regular font has `[400]`. */
  readonly weights: readonly number[];
  /** Variation axes; empty for a static font. */
  readonly axes: readonly VariableAxis[];
  /** File formats available through the recorded sources and distributions. */
  readonly formats: readonly FontFormat[];
  readonly license: FontLicense;
  readonly source?: FontSource;
  readonly distribution?: FontDistribution;
  /** Measured files. Built-in families always have them; custom ones may not. */
  readonly files?: readonly MeasuredFontFile[];
  /** Measured Ethiopic coverage, for characters present in every style. */
  readonly coverage?: EthiopicCoverage;
  /** Languages whose base letters are all covered (measured; see standards/fonts). */
  readonly languages?: readonly string[];
  /** Whether every printable Basic Latin character (U+0020–U+007E) is covered. */
  readonly basicLatin?: boolean;
  readonly verification?: Verification;
}

/** How a system font is installed on one platform version. */
export interface SystemFontInstall {
  /** "Windows 10", "macOS 26 Tahoe". */
  readonly platform: string;
  /** The family name on that platform. */
  readonly family: string;
  readonly weights: readonly number[];
  /**
   * `default`: installed with the system. `optional`: installed with a feature or language
   * pack. `listed`: the vendor lists it as included, installed or downloadable on demand.
   */
  readonly availability: "default" | "optional" | "listed";
  readonly note?: string;
}

/**
 * A font that operating systems install. Applications can name it in a font stack but must
 * not redistribute it; its coverage isn't measured because its files aren't redistributable.
 */
export interface SystemFontFamily {
  readonly kind: "system";
  readonly id: string;
  /** Primary family name. */
  readonly family: string;
  readonly vendor: string;
  readonly description: string;
  readonly installs: readonly SystemFontInstall[];
  readonly license: FontLicense;
  readonly verification: Verification;
}

export type FontFamily = WebFontFamily | SystemFontFamily;
