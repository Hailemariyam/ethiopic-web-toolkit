import { getFontCatalog } from "@ethiopic/fonts";
import { describe, expect, it } from "vitest";

import {
  createPresetRegistry,
  createTypography,
  getPresetRegistry,
  TYPOGRAPHY_PRESETS,
  validateTypographyPreset,
} from "../index.js";

describe("built-in presets", () => {
  it("are the six presets of SRS §9.2", () => {
    expect(TYPOGRAPHY_PRESETS.map((preset) => preset.name)).toEqual([
      "General web applications",
      "Government documents",
      "Administrative dashboards",
      "Educational platforms",
      "Editorial content",
      "Formal reports",
    ]);
    expect(getPresetRegistry().list()).toEqual(TYPOGRAPHY_PRESETS);
  });

  it("are valid, documented and frozen", () => {
    for (const preset of TYPOGRAPHY_PRESETS) {
      expect(validateTypographyPreset(preset), preset.id).toEqual([]);
      expect(preset.rationale.length, preset.id).toBeGreaterThan(2);
      expect(Object.isFrozen(preset)).toBe(true);
    }
  });

  it("use catalog fonts that cover all of Ethiopic and Basic Latin, under the OFL", () => {
    for (const preset of TYPOGRAPHY_PRESETS) {
      const { config } = createTypography({ preset: preset.id });
      for (const family of [config.ethiopic.family, config.latin.family]) {
        const font = getFontCatalog()
          .list()
          .find((entry) => entry.family === family);
        expect(font?.kind, `${preset.id}: ${family}`).toBe("web");
        if (font?.kind !== "web") continue;
        expect(font.coverage?.missing, family).toEqual([]);
        expect(font.basicLatin, family).toBe(true);
        expect(font.license.id, family).toBe("OFL-1.1");
      }
    }
  });

  it("follow their stated reasons", () => {
    for (const preset of TYPOGRAPHY_PRESETS) {
      const typography = createTypography({ preset: preset.id });
      const { config } = typography;
      // WCAG 2.2 SC 1.4.8: body line height at least 1.5, no justified text, lines up to 80ch.
      expect(config.latin.lineHeight, preset.id).toBeGreaterThanOrEqual(1.5);
      expect(config.textAlign, preset.id).not.toBe("justify");
      expect(config.measure ?? 80, preset.id).toBeLessThanOrEqual(80);
      // Ethiopic gets about 0.3 more line height, in body text and in headings.
      const difference = (a: number, b: number) => Math.round((a - b) * 100) / 100;
      const body = difference(config.ethiopic.lineHeight, config.latin.lineHeight);
      const headings = difference(
        config.ethiopic.headings.lineHeight,
        config.latin.headings.lineHeight,
      );
      expect(body, preset.id).toBeGreaterThanOrEqual(0.2);
      expect(body, preset.id).toBeLessThanOrEqual(0.3);
      expect(headings, preset.id).toBeGreaterThanOrEqual(0.15);
      // Weights the fonts have, so nothing is faked.
      expect(typography.warnings, preset.id).toEqual([]);
      // Headings are never smaller than body text.
      expect(config.fontSize.headings.h6).toBe(config.fontSize.steps.base);
      // The Latin text uses the Ethiopic font's Latin letters.
      expect(config.latin.family).toBe(config.ethiopic.family);
    }
  });

  it("differ in what they are for", () => {
    const config = (id: string) => createTypography({ preset: id }).config;
    expect(config("administrative-dashboard").fontSize.base).toBe(0.875);
    expect(config("administrative-dashboard").tabularNumbers).toBe("tables");
    expect(config("educational").fontSize.base).toBe(1.25);
    expect(config("editorial").ethiopic.family).toBe("Noto Serif Ethiopic");
    expect(config("editorial").ethiopic.generic).toBe("serif");
    expect(config("formal-reports").measure).toBe(80);
    expect(config("government-documents").titleAlign).toBe("center");
    expect(config("government-documents").ethiopic.emphasis).toBe("bold");
    expect(config("general-web").ethiopic.emphasis).toBe("italic");
  });
});

describe("preset registry", () => {
  const custom = {
    id: "signage",
    name: "Signage",
    description: "Large text for screens in public places.",
    options: { fontSize: { base: 2 }, lineHeight: { ethiopic: 1.5, latin: 1.3 } },
    rationale: ["Read from a distance."],
  };

  it("registers validated custom presets", () => {
    const registry = createPresetRegistry();
    registry.register(custom);
    expect(registry.size).toBe(7);
    const { config } = createTypography({ preset: "signage" }, { presets: registry });
    expect(config.fontSize.base).toBe(2);
    expect(config.ethiopic.lineHeight).toBe(1.5);
    expect(createPresetRegistry({ builtIns: false }).size).toBe(0);
  });

  it("refuses invalid presets", () => {
    const registry = createPresetRegistry({ builtIns: false });
    expect(() => registry.register({ ...custom, id: "Signage" })).toThrow(/id/);
    expect(validateTypographyPreset("x")).toEqual([
      { path: "", message: 'must be an object, got "x"' },
    ]);
    expect(
      validateTypographyPreset({
        id: "x",
        name: "",
        description: " ",
        rationale: [""],
        options: { preset: "general-web", lineHeight: 9 },
        extra: true,
      }).map((issue) => issue.path),
    ).toEqual([
      "extra",
      "name",
      "description",
      "rationale",
      "options.preset",
      "options.lineHeight",
    ]);
    expect(
      validateTypographyPreset({ ...custom, options: null }).map((issue) => issue.path),
    ).toEqual(["options"]);
  });

  it("reports listener errors to its handler", () => {
    const errors: unknown[] = [];
    const registry = createPresetRegistry({ onListenerError: (error) => errors.push(error) });
    registry.on("register", () => {
      throw new Error("listener");
    });
    registry.register(custom);
    expect(errors).toHaveLength(1);
  });
});
