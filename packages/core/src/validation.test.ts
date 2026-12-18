import { describe, expect, it } from "vitest";
import { EthiopicError, ValidationError } from "./errors.js";
import {
  describeValue,
  isCanonicalLanguageTag,
  isIdentifier,
  isLanguageTag,
  isNonEmptyString,
  isPlainObject,
  joinPath,
  unknownKeyIssues,
} from "./validation.js";

describe("validation helpers", () => {
  it("recognises plain objects", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject(new Date())).toBe(false);
    expect(isPlainObject("x")).toBe(false);
  });

  it("recognises non-empty strings", () => {
    expect(isNonEmptyString("ሀ")).toBe(true);
    expect(isNonEmptyString("  ")).toBe(false);
    expect(isNonEmptyString(1)).toBe(false);
  });

  it("accepts kebab-case identifiers only", () => {
    for (const id of ["power-geez", "sera", "layout-2", "a1-b2-c3"]) {
      expect(isIdentifier(id), id).toBe(true);
    }
    for (const id of ["Power-Geez", "power_geez", "-x", "x-", "x--y", "", "ሀ", 3]) {
      expect(isIdentifier(id), String(id)).toBe(false);
    }
  });

  it("checks BCP 47 tags, and canonical form separately", () => {
    expect(isLanguageTag("am")).toBe(true);
    expect(isLanguageTag("OM-ethi")).toBe(true);
    expect(isLanguageTag("am-ET")).toBe(true);
    expect(isLanguageTag("not a tag")).toBe(false);
    expect(isLanguageTag("")).toBe(false);
    expect(isLanguageTag(42)).toBe(false);
    expect(isCanonicalLanguageTag("om-Ethi")).toBe(true);
    expect(isCanonicalLanguageTag("OM-ethi")).toBe(false);
    expect(isCanonicalLanguageTag("x")).toBe(false);
  });

  it("describes values without echoing long input", () => {
    expect(describeValue("ok")).toBe('"ok"');
    expect(describeValue("x".repeat(50))).toBe(`"${"x".repeat(40)}…"`);
    expect(describeValue(null)).toBe("null");
    expect(describeValue([1])).toBe("an array");
    expect(describeValue({ toString: () => "hacked" })).toBe("an object");
    expect(describeValue(() => {})).toBe("a function");
    expect(describeValue(undefined)).toBe("undefined");
    expect(describeValue(3)).toBe("3");
  });

  it("joins property paths", () => {
    expect(joinPath("", "language")).toBe("language");
    expect(joinPath("keyboard", "layout")).toBe("keyboard.layout");
    expect(joinPath("languages", 2)).toBe("languages[2]");
  });

  it("reports unknown keys", () => {
    expect(unknownKeyIssues({ a: 1, lnaguage: "am" }, ["a", "language"], "core")).toEqual([
      { path: "core.lnaguage", message: "is not a known option (expected one of: a, language)" },
    ]);
  });
});

describe("errors", () => {
  it("lists every issue in a ValidationError", () => {
    const error = new ValidationError("Configuration", [
      { path: "language", message: "must be a tag" },
      { path: "", message: "is broken" },
    ]);
    expect(error).toBeInstanceOf(EthiopicError);
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe("INVALID_VALUE");
    expect(error.name).toBe("ValidationError");
    expect(error.message).toBe(
      "Configuration is invalid:\n  - language: must be a tag\n  - (value): is broken",
    );
    expect(error.issues).toHaveLength(2);
  });

  it("keeps the cause of an EthiopicError", () => {
    const cause = new Error("root");
    const error = new EthiopicError("UNKNOWN_ID", "missing", { cause });
    expect(error.cause).toBe(cause);
    expect(error.name).toBe("EthiopicError");
  });
});
