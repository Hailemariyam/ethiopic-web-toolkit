import type { FontFamily, FontLicense, LicenseTerms } from "./types.js";

/** Terms of the SIL Open Font License 1.1 (https://openfontlicense.org). */
export const OFL_TERMS: LicenseTerms = Object.freeze({
  redistribute: true,
  modify: true,
  attribution: true,
  permissionRequired: false,
});

/** Terms for fonts that ship with an operating system: use them where installed, never copy them. */
export const SYSTEM_FONT_TERMS: LicenseTerms = Object.freeze({
  redistribute: false,
  modify: false,
  attribution: false,
  permissionRequired: true,
});

/**
 * The five licence situations SRS §8.4 asks the toolkit to tell apart. A licence can fall
 * into several: the OFL is redistributable, permits modification and requires attribution.
 */
export type LicenseClass =
  | "redistributable"
  | "use-only"
  | "attribution-required"
  | "modification-permitted"
  | "permission-required";

/** Lists the classes a licence falls into, in the order of {@link LicenseClass}. */
export function classifyLicense(license: FontLicense): LicenseClass[] {
  const { terms } = license;
  const classes: LicenseClass[] = [terms.redistribute ? "redistributable" : "use-only"];
  if (terms.attribution) classes.push("attribution-required");
  if (terms.modify) classes.push("modification-permitted");
  if (terms.permissionRequired) classes.push("permission-required");
  return classes;
}

/** True when the licence lets you serve the font files from your own servers or bundle. */
export function canSelfHost(font: FontFamily): boolean {
  return font.kind === "web" && font.license.terms.redistribute;
}

/**
 * True when a modified copy (a subset or a converted file counts) must be renamed, because the
 * licence reserves font names. Serving the files unchanged needs no renaming.
 */
export function mustRenameWhenModified(font: FontFamily): boolean {
  return font.license.reservedFontNames.length > 0;
}

/**
 * The attribution to ship with redistributed copies: family, copyright and licence. Put it
 * in your third-party notices; the OFL also requires the licence text itself to accompany
 * the font files.
 */
export function createAttribution(font: FontFamily): string {
  const { license } = font;
  return `${font.family}: ${license.copyright}. Licensed under the ${license.name} (${license.url}).`;
}
