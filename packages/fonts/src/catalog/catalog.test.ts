import { BUILT_IN_LANGUAGES, EthiopicError, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import exemplars from "../../scripts/data/exemplars.json" with { type: "json" };
import sources from "../../scripts/data/sources.json" with { type: "json" };
import { OFL_TERMS } from "../licensing.js";
import type { WebFontFamily } from "../types.js";
import { validateFontFamily } from "../validate.js";
import { CURATED_FAMILIES } from "./families.js";
import {
  createFontCatalog,
  findFonts,
  FONT_FAMILIES,
  getFontCatalog,
  WEB_FONT_FAMILIES,
} from "./index.js";
import { MEASURED_LANGUAGES, MEASUREMENTS } from "./measurements.generated.js";
import { ETHIOPIC_SYSTEM_FALLBACKS, SYSTEM_FAMILIES } from "./system.js";

const byId = (id: string) => WEB_FONT_FAMILIES.find((font) => font.id === id) as WebFontFamily;
const years = (text: string) => text.match(/\d{4}(?:-\d{4})?/g) ?? [];
const COMMIT = /\/[0-9a-f]{40}\//;

describe("built-in web fonts agree with their measured files", () => {
  it("measures exactly the curated families, from the pinned sources", () => {
    const ids = CURATED_FAMILIES.map((family) => family.id);
    expect(Object.keys(MEASUREMENTS).sort()).toEqual([...ids].sort());
    expect(sources.families.map((family) => family.id).sort()).toEqual([...ids].sort());
    for (const family of sources.families) {
      expect(family.commit).toMatch(/^[0-9a-f]{40}$/);
      for (const file of family.files) expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it.each(WEB_FONT_FAMILIES)("$id: names, category and licence match the files", (font) => {
    const files = MEASUREMENTS[font.id]?.files ?? [];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(file.familyName).toBe(font.family);
      expect(file.monospace).toBe(font.category === "monospace");
      expect(file.url).toMatch(COMMIT);
      // The licence file's copyright years and the font's own notice must agree.
      expect(years(file.copyright)).toEqual(years(font.license.copyright).slice(0, 1));
      expect(file.licenseUrl).toMatch(/scripts\.sil\.org\/OFL|openfontlicense\.org/);
    }
    expect(font.license).toMatchObject({ id: "OFL-1.1", terms: OFL_TERMS });
  });

  it.each(WEB_FONT_FAMILIES)("$id: weights come from the weight axis or weight class", (font) => {
    const axis = font.axes.find((entry) => entry.tag === "wght");
    if (axis) {
      expect(font.weights[0]).toBeGreaterThanOrEqual(axis.min);
      expect(font.weights.at(-1)).toBeLessThanOrEqual(axis.max);
    } else {
      expect(font.weights).toEqual([...new Set(font.files?.map((file) => file.weightClass))]);
    }
    expect(font.styles).toEqual([...new Set(font.files?.map((file) => file.style))].sort());
  });

  it("records the measured facts the catalog documents", () => {
    expect(byId("noto-sans-ethiopic")).toMatchObject({
      weights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
      axes: [
        { tag: "wght", min: 100, default: 400, max: 900 },
        { tag: "wdth", min: 62.5, default: 100, max: 100 },
      ],
      coverage: { covered: 523, total: 523, unassignedMapped: 0 },
    });
    expect(byId("menbere").weights).toEqual([100, 200, 300, 400, 500, 600, 700]);
    expect(byId("abyssinica-sil")).toMatchObject({ weights: [400], axes: [], styles: ["normal"] });
    // Google Sans covers every Ethiopic block except Extended-B.
    const googleSans = byId("google-sans");
    expect(googleSans.styles).toEqual(["italic", "normal"]);
    expect(googleSans.weights).toEqual([400, 500, 600, 700]);
    expect(googleSans.coverage?.covered).toBe(495);
    expect(googleSans.coverage?.missing.every((range) => range.start >= 0x1e7e0)).toBe(true);
    // Hibur Mono maps 61 code points that Unicode hasn't assigned.
    expect(byId("hibur-mono").coverage).toMatchObject({ covered: 523, unassignedMapped: 61 });
  });

  it("reports only languages that could be measured, using core's ids", () => {
    const coreIds = BUILT_IN_LANGUAGES.map((language) => language.id);
    expect(MEASURED_LANGUAGES).toEqual(Object.keys(exemplars.languages));
    for (const font of WEB_FONT_FAMILIES) {
      for (const language of font.languages ?? []) {
        expect(MEASURED_LANGUAGES).toContain(language);
        expect(coreIds).toContain(language);
      }
      expect(font.basicLatin).toBe(true);
    }
  });

  it("measures the Fontsource subsets against the originals", () => {
    for (const font of WEB_FONT_FAMILIES) {
      const fontsource = font.distribution?.fontsource;
      // Together the subsets keep every Ethiopic character, and every name the licence needs.
      expect(fontsource?.measured, font.id).toMatchObject({
        ethiopicCovered: font.coverage?.covered,
        droppedEthiopic: 0,
        metadataIntact: true,
      });
      expect(fontsource?.files.every((file) => /^[0-9a-f]{64}$/.test(file.sha256 ?? ""))).toBe(
        true,
      );
      const hashed = sources.families.find((family) => family.id === font.id)?.fontsource ?? {};
      expect(Object.keys(hashed).sort()).toEqual(fontsource?.files.map((file) => file.path).sort());
    }
    // They do drop other characters: Abyssinica SIL loses spaces, joiners, superscripts and more.
    expect(byId("abyssinica-sil").distribution?.fontsource?.measured?.droppedOther).toBe(105);
  });

  it("cites pinned references and lists Ethiopic and Latin files for every style", () => {
    for (const font of WEB_FONT_FAMILIES) {
      expect(font.verification?.references.some((url) => COMMIT.test(url))).toBe(true);
      const fontsource = font.distribution?.fontsource;
      expect(fontsource).toBeDefined();
      for (const style of font.styles) {
        for (const subset of ["ethiopic", "latin"]) {
          expect(
            fontsource?.files.some((file) => file.style === style && file.subset === subset),
            `${font.id} ${style} ${subset}`,
          ).toBe(true);
        }
      }
      expect(font.formats).toContain("woff2");
    }
  });

  it("records the Reserved Font Names of Abyssinica SIL only, with the authors' web fonts", () => {
    const reserved = WEB_FONT_FAMILIES.filter((font) => font.license.reservedFontNames.length > 0);
    expect(reserved.map((font) => font.id)).toEqual(["abyssinica-sil"]);
    const abyssinica = byId("abyssinica-sil");
    expect(abyssinica.license.reservedFontNames).toEqual(["Abyssinica", "SIL"]);
    // Self-hosting under a reserved name needs the authors' own files (OFL-FAQ 2.5-2.8).
    expect(abyssinica.source?.release).toMatchObject({
      version: "2.300",
      sha256: "725e6cd58be6495e0e53f367608db36d9f818498bccba739d742892c5a3d8151",
      webFonts: expect.arrayContaining(["AbyssinicaSIL-2.300/web/AbyssinicaSIL-Regular.woff2"]),
    });
    // The measured file is SIL's own release TTF, byte for byte.
    expect(MEASUREMENTS["abyssinica-sil"]?.files[0]?.sha256).toBe(
      "f0e4fb92ee26967a3e6462342494956a3798b952345f917e1388913bb191cf2b",
    );
  });

  it("matches each recorded release to the version inside its files", () => {
    // Font revisions are fixed-point numbers. A three-part release tag maps onto one: Hibur
    // Mono's v1.0.1 release ships "Version 1.001" (its TTF is byte-identical to the measured one).
    const revision = (tag: string) => {
      const [major, minor, patch] = tag.split(".");
      return patch === undefined ? tag : `${major}.${minor}${patch.padStart(2, "0")}`;
    };
    expect(revision("1.0.1")).toBe("1.001");
    expect(revision("2.300")).toBe("2.300");
    let checked = 0;
    for (const font of WEB_FONT_FAMILIES) {
      const release = font.source?.release;
      if (!release) continue;
      for (const file of font.files ?? []) {
        expect(file.version.match(/^Version (\d+\.\d+)/)?.[1], font.id).toBe(
          revision(release.version),
        );
        checked++;
      }
    }
    expect(checked).toBe(6);
  });

  it("passes validation and is frozen", () => {
    for (const font of FONT_FAMILIES) {
      expect(validateFontFamily(font), font.id).toEqual([]);
    }
    expect(Object.isFrozen(WEB_FONT_FAMILIES[0])).toBe(true);
  });
});

describe("system fonts", () => {
  it("orders fallbacks by how reliably they are installed", () => {
    expect(ETHIOPIC_SYSTEM_FALLBACKS).toEqual(["Kefa III", "Kefa", "Ebrima", "Nyala"]);
  });

  it("are never redistributable, and cite the vendor's font lists", () => {
    for (const font of SYSTEM_FAMILIES) {
      expect(font.license.terms.redistribute).toBe(false);
      expect(font.verification.references.length).toBeGreaterThan(0);
    }
    const nyala = SYSTEM_FAMILIES.find((font) => font.id === "nyala");
    expect(nyala?.installs.every((install) => install.availability === "optional")).toBe(true);
  });
});

describe("queries", () => {
  it("filters by category, weight, style, variability, coverage and language", () => {
    const ids = (query: Parameters<typeof findFonts>[1]) =>
      findFonts(FONT_FAMILIES, query).map((font) => font.id);
    expect(ids({ category: "serif" })).toEqual(["noto-serif-ethiopic", "abyssinica-sil"]);
    expect(ids({ category: "monospace" })).toEqual(["hibur-mono"]);
    expect(ids({ weight: 850 })).toEqual(["noto-sans-ethiopic", "noto-serif-ethiopic"]);
    expect(ids({ style: "italic" })).toEqual(["google-sans"]);
    expect(ids({ variable: false })).toEqual(["abyssinica-sil", "hibur-mono", "agbalumo"]);
    expect(ids({ fullCoverage: false })).toEqual(["google-sans"]);
    expect(ids({ language: "byn", kind: "web" })).toHaveLength(7);
    expect(ids({ kind: "system" })).toEqual(["kefa", "ebrima", "nyala"]);
    expect(ids({ selfHostable: false })).toEqual(["kefa", "ebrima", "nyala"]);
    expect(ids({ selfHostable: true, weight: 400 })).toHaveLength(7);
    expect(ids({})).toHaveLength(10);
  });
});

describe("font catalog", () => {
  it("holds the built-ins and accepts validated custom families", () => {
    const catalog = createFontCatalog();
    expect(catalog.size).toBe(10);
    expect(catalog.find({ kind: "system" })).toHaveLength(3);
    expect(catalog.getWebFont("menbere").family).toBe("Menbere");
    expect(() => catalog.getWebFont("nyala")).toThrow(EthiopicError);

    const custom = createFontCatalog({ builtIns: false, onListenerError: () => {} });
    custom.register({
      ...byId("menbere"),
      id: "acme-sans",
      family: "Acme Sans",
      files: undefined,
      coverage: undefined,
    } as unknown as WebFontFamily);
    expect(custom.find({ fullCoverage: false }).map((font) => font.id)).toEqual(["acme-sans"]);
    expect(() =>
      custom.register({ ...byId("menbere"), id: "Bad Id", weights: [] } as WebFontFamily),
    ).toThrow(ValidationError);
  });

  it("shares one default catalog", () => {
    expect(getFontCatalog()).toBe(getFontCatalog());
  });
});
