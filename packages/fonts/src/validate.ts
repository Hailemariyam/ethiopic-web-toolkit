import type { ValidationIssue } from "@ethiopic/core";
import {
  describeValue,
  isCanonicalLanguageTag,
  isIdentifier,
  isNonEmptyString,
  isPlainObject,
  joinPath,
} from "@ethiopic/core";

const CATEGORIES = [
  "sans-serif",
  "serif",
  "display",
  "decorative",
  "traditional",
  "handwriting",
  "monospace",
];
const STYLES = ["normal", "italic"];
const FORMATS = ["woff2", "woff", "truetype", "opentype"];
const TERMS = ["redistribute", "modify", "attribution", "permissionRequired"];
const AXIS_TAG = /^[A-Za-z0-9]{4}$/;
const SHA256 = /^[0-9a-f]{64}$/;

/**
 * Metadata URLs end up in links, so only `https:` is accepted: a `javascript:` or `data:`
 * URL in a custom font definition must never become something a user can click.
 */
export function isHttpsUrl(value: unknown): value is string {
  return typeof value === "string" && /^https:\/\/[^\s/?#]+[^\s]*$/i.test(value);
}

function httpsUrl(value: unknown, path: string, issues: ValidationIssue[]): void {
  if (!isHttpsUrl(value)) {
    issues.push({ path, message: `must be an https: URL, got ${describeValue(value)}` });
  }
}

function stringList(value: unknown, path: string, issues: ValidationIssue[], allowed?: string[]) {
  if (!Array.isArray(value) || value.length === 0) {
    issues.push({ path, message: "must be a non-empty array" });
    return;
  }
  value.forEach((entry: unknown, index) => {
    const ok = allowed
      ? typeof entry === "string" && allowed.includes(entry)
      : isNonEmptyString(entry);
    if (!ok) {
      issues.push({
        path: joinPath(path, index),
        message: allowed
          ? `must be one of ${allowed.join(", ")}, got ${describeValue(entry)}`
          : "must be a non-empty string",
      });
    }
  });
}

function validateLicense(value: unknown, issues: ValidationIssue[]): void {
  if (!isPlainObject(value)) {
    issues.push({ path: "license", message: "must be an object describing the font's licence" });
    return;
  }
  for (const key of ["id", "name", "copyright"]) {
    if (!isNonEmptyString(value[key])) {
      issues.push({ path: `license.${key}`, message: "must be a non-empty string" });
    }
  }
  httpsUrl(value.url, "license.url", issues);
  if (!Array.isArray(value.reservedFontNames)) {
    issues.push({ path: "license.reservedFontNames", message: "must be an array (empty if none)" });
  }
  const terms = value.terms;
  if (!isPlainObject(terms)) {
    issues.push({ path: "license.terms", message: "must state what the licence allows" });
    return;
  }
  for (const key of TERMS) {
    if (typeof terms[key] !== "boolean") {
      issues.push({ path: `license.terms.${key}`, message: "must be true or false" });
    }
  }
}

function validateWeights(value: unknown, issues: ValidationIssue[]): void {
  if (!Array.isArray(value) || value.length === 0) {
    issues.push({ path: "weights", message: "must list at least one weight" });
    return;
  }
  value.forEach((weight: unknown, index) => {
    if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 1 || weight > 1000) {
      issues.push({ path: `weights[${index}]`, message: "must be an integer from 1 to 1000" });
    }
  });
}

function validateAxes(value: unknown, issues: ValidationIssue[]): void {
  if (!Array.isArray(value)) {
    issues.push({ path: "axes", message: "must be an array (empty for a static font)" });
    return;
  }
  value.forEach((axis: unknown, index) => {
    const path = `axes[${index}]`;
    if (!isPlainObject(axis) || typeof axis.tag !== "string" || !AXIS_TAG.test(axis.tag)) {
      issues.push({ path, message: "must have a four-character tag such as wght" });
      return;
    }
    const { min, default: initial, max } = axis;
    if (
      typeof min !== "number" ||
      typeof initial !== "number" ||
      typeof max !== "number" ||
      !(min <= initial && initial <= max)
    ) {
      issues.push({ path, message: "must have numbers with min ≤ default ≤ max" });
    }
  });
}

function validateVerification(value: unknown, issues: ValidationIssue[]): void {
  if (!isPlainObject(value)) {
    issues.push({ path: "verification", message: "must be an object" });
    return;
  }
  if (!isNonEmptyString(value.checkedAt)) {
    issues.push({ path: "verification.checkedAt", message: "must be a date (YYYY-MM-DD)" });
  }
  if (!Array.isArray(value.references) || value.references.length === 0) {
    issues.push({ path: "verification.references", message: "must cite at least one source" });
    return;
  }
  value.references.forEach((url: unknown, index) => {
    httpsUrl(url, `verification.references[${index}]`, issues);
  });
}

function validateSource(value: unknown, issues: ValidationIssue[]): void {
  if (!isPlainObject(value)) {
    issues.push({ path: "source", message: "must be an object" });
    return;
  }
  httpsUrl(value.repository, "source.repository", issues);
  const release = value.release;
  if (release === undefined) return;
  if (!isPlainObject(release)) {
    issues.push({ path: "source.release", message: "must be an object" });
    return;
  }
  if (!isNonEmptyString(release.version)) {
    issues.push({ path: "source.release.version", message: "must be a non-empty string" });
  }
  httpsUrl(release.url, "source.release.url", issues);
  if (
    release.sha256 !== undefined &&
    !(typeof release.sha256 === "string" && SHA256.test(release.sha256))
  ) {
    issues.push({ path: "source.release.sha256", message: "must be 64 lowercase hex digits" });
  }
  if (release.webFonts !== undefined)
    stringList(release.webFonts, "source.release.webFonts", issues);
}

/**
 * Returns every problem with a font family definition; an empty list means it is valid.
 * Custom definitions are data, never code: nothing in them is evaluated (SRS §15.4).
 */
export function validateFontFamily(value: unknown): ValidationIssue[] {
  if (!isPlainObject(value)) {
    return [{ path: "", message: `must be a plain object, got ${describeValue(value)}` }];
  }
  const issues: ValidationIssue[] = [];
  if (!isIdentifier(value.id)) {
    issues.push({ path: "id", message: `must be a kebab-case id, got ${describeValue(value.id)}` });
  }
  if (!isNonEmptyString(value.family)) {
    issues.push({ path: "family", message: "must be the font's family name" });
  }
  if (!isNonEmptyString(value.description)) {
    issues.push({ path: "description", message: "must be a non-empty string" });
  }
  validateLicense(value.license, issues);

  if (value.kind === "system") {
    if (!isNonEmptyString(value.vendor)) {
      issues.push({ path: "vendor", message: "must be a non-empty string" });
    }
    if (!Array.isArray(value.installs) || value.installs.length === 0) {
      issues.push({ path: "installs", message: "must list at least one platform install" });
    }
    if (value.verification === undefined) {
      issues.push({
        path: "verification",
        message: "is required for a system font: cite the vendor's font list",
      });
    } else {
      validateVerification(value.verification, issues);
    }
    return issues;
  }
  if (value.kind !== "web") {
    issues.push({
      path: "kind",
      message: `must be "web" or "system", got ${describeValue(value.kind)}`,
    });
    return issues;
  }

  if (typeof value.category !== "string" || !CATEGORIES.includes(value.category)) {
    issues.push({
      path: "category",
      message: `must be one of ${CATEGORIES.join(", ")}, got ${describeValue(value.category)}`,
    });
  }
  stringList(value.designers, "designers", issues);
  stringList(value.styles, "styles", issues, STYLES);
  stringList(value.formats, "formats", issues, FORMATS);
  validateWeights(value.weights, issues);
  validateAxes(value.axes, issues);
  if (value.source !== undefined) validateSource(value.source, issues);
  if (value.verification !== undefined) validateVerification(value.verification, issues);
  if (value.languages !== undefined) {
    if (!Array.isArray(value.languages)) {
      issues.push({ path: "languages", message: "must be an array of BCP 47 tags" });
    } else {
      value.languages.forEach((tag: unknown, index) => {
        if (!isCanonicalLanguageTag(tag)) {
          issues.push({
            path: `languages[${index}]`,
            message: `must be a canonical BCP 47 tag, got ${describeValue(tag)}`,
          });
        }
      });
    }
  }
  return issues;
}
