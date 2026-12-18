import { describe, expect, it } from "vitest";
import { FONT_FAMILIES } from "./catalog/index.js";
import { isHttpsUrl, validateFontFamily } from "./validate.js";

const web = FONT_FAMILIES.find((font) => font.id === "menbere");
const system = FONT_FAMILIES.find((font) => font.id === "ebrima");
const paths = (value: unknown) => validateFontFamily(value).map((issue) => issue.path);

describe("validateFontFamily", () => {
  it("rejects non-objects and unknown kinds", () => {
    expect(paths(null)).toEqual([""]);
    expect(paths({ ...web, kind: "cloud" })).toEqual(["kind"]);
  });

  it("checks the shared fields and the licence", () => {
    expect(paths({ ...web, id: "X", family: "", description: 4, license: null })).toEqual([
      "id",
      "family",
      "description",
      "license",
    ]);
    expect(
      paths({
        ...web,
        license: {
          id: "",
          name: "x",
          url: "javascript:alert(1)",
          copyright: "x",
          reservedFontNames: "none",
          terms: { redistribute: "yes" },
        },
      }),
    ).toEqual([
      "license.id",
      "license.url",
      "license.reservedFontNames",
      "license.terms.redistribute",
      "license.terms.modify",
      "license.terms.attribution",
      "license.terms.permissionRequired",
    ]);
    expect(paths({ ...web, license: { ...web?.license, terms: undefined } })).toEqual([
      "license.terms",
    ]);
  });

  it("checks web font details", () => {
    expect(
      paths({
        ...web,
        category: "fancy",
        designers: [],
        styles: ["oblique"],
        formats: ["eot"],
        weights: [400, 1200],
        axes: [{ tag: "weight" }, { tag: "wght", min: 500, default: 400, max: 900 }],
        languages: ["AM", 3],
      }),
    ).toEqual([
      "category",
      "designers",
      "styles[0]",
      "formats[0]",
      "weights[1]",
      "axes[0]",
      "axes[1]",
      "languages[0]",
      "languages[1]",
    ]);
    expect(paths({ ...web, weights: [], axes: "none", languages: "am", designers: [" "] })).toEqual(
      ["designers[0]", "weights", "axes", "languages"],
    );
  });

  it("accepts only https: URLs, so metadata can't become a script link", () => {
    expect(isHttpsUrl("https://openfontlicense.org")).toBe(true);
    for (const url of [
      "http://example.com",
      "javascript:alert(1)",
      "data:text/html,x",
      "https://",
      "https://a b",
      4,
    ]) {
      expect(isHttpsUrl(url), String(url)).toBe(false);
    }
  });

  it("checks sources and citations", () => {
    expect(paths({ ...web, source: "github" })).toEqual(["source"]);
    expect(
      paths({
        ...web,
        source: {
          repository: "ftp://x",
          release: { version: "", url: "https://x.org/a.zip", sha256: "ABC", webFonts: [] },
        },
        verification: { checkedAt: "", references: ["https://x.org", "javascript:void 0"] },
      }),
    ).toEqual([
      "source.repository",
      "source.release.version",
      "source.release.sha256",
      "source.release.webFonts",
      "verification.checkedAt",
      "verification.references[1]",
    ]);
    expect(paths({ ...web, source: { repository: "https://x.org", release: 1 } })).toEqual([
      "source.release",
    ]);
    expect(paths({ ...web, verification: { checkedAt: "2026-12-17", references: [] } })).toEqual([
      "verification.references",
    ]);
    expect(paths({ ...web, verification: null })).toEqual(["verification"]);
  });

  it("checks system font details", () => {
    expect(paths({ ...system, vendor: "", installs: [], verification: undefined })).toEqual([
      "vendor",
      "installs",
      "verification",
    ]);
    expect(
      paths({ ...system, verification: { checkedAt: "2026-12-17", references: ["http://x"] } }),
    ).toEqual(["verification.references[0]"]);
  });
});
