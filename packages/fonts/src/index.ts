export type {
  BlockCoverage,
  EthiopicCoverage,
  FontCategory,
  FontDistribution,
  FontFamily,
  FontFormat,
  FontLicense,
  FontRelease,
  FontSource,
  FontsourceFile,
  FontsourceMeasurement,
  FontStyle,
  LicenseTerms,
  MeasuredFontFile,
  SystemFontFamily,
  SystemFontInstall,
  VariableAxis,
  Verification,
  WebFontFamily,
} from "./types.js";

export type { FontCatalog, FontCatalogOptions, FontQuery } from "./catalog/index.js";
export {
  createFontCatalog,
  findFonts,
  FONT_FAMILIES,
  getFontCatalog,
  WEB_FONT_FAMILIES,
} from "./catalog/index.js";
export { ETHIOPIC_SYSTEM_FALLBACKS, SYSTEM_FAMILIES } from "./catalog/system.js";
export { MEASURED_LANGUAGES } from "./catalog/measurements.generated.js";
export { isHttpsUrl, validateFontFamily } from "./validate.js";

export type { LicenseClass } from "./licensing.js";
export {
  canSelfHost,
  classifyLicense,
  createAttribution,
  mustRenameWhenModified,
  OFL_TERMS,
  SYSTEM_FONT_TERMS,
} from "./licensing.js";

export type {
  FontDisplay,
  FontFaceRule,
  FontFaceSource,
  FontFacesOptions,
  PreloadLink,
  SelfHostedFile,
} from "./css.js";
export {
  createFontFaceCss,
  createFontFaceRules,
  createFontFaces,
  createFontStack,
  createPreloadLinks,
  cssString,
  ETHIOPIC_UNICODE_RANGE,
  formatFontFaceSources,
  formatFromUrl,
  formatUnicodeRange,
  formatWeight,
  quoteFontFamily,
} from "./css.js";

export type { FontsourceImports, GoogleFontsOptions } from "./sources.js";
export { createGoogleFontsUrl, getFontsourceImports } from "./sources.js";

export {
  canRender,
  hasFullEthiopicCoverage,
  intersectRanges,
  measureEthiopicCoverage,
  missingCharacters,
  parseExemplarCharacters,
  subtractRanges,
} from "./coverage.js";

export type { SampleSegment, SampleText } from "./preview.js";
export { getBlockCharacters, getSampleText, SAMPLE_TEXTS, sampleToString } from "./preview.js";
