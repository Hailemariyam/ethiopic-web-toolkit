import { createTypography, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";
import { describe, expect, it } from "vitest";

import type { Settings } from "./settings.js";
import {
  createSnippet,
  emValue,
  fontByFamily,
  fontById,
  minimalOptions,
  presetSettings,
  RATIOS,
  toOptions,
} from "./settings.js";

const config = (options: Parameters<typeof createTypography>[0]) =>
  createTypography(options).config;

describe("typography page settings", () => {
  it("reproduce every preset exactly", () => {
    for (const preset of TYPOGRAPHY_PRESETS) {
      const settings = presetSettings(preset.id);
      expect(config(toOptions(settings)), preset.id).toEqual(config({ preset: preset.id }));
      expect(minimalOptions(settings), preset.id).toEqual({ preset: preset.id });
      // The preset's scale ratio is one the control offers.
      expect(
        RATIOS.map((ratio) => ratio.value),
        preset.id,
      ).toContain(settings.ratio);
    }
  });

  it("give the same result with only the changes from the preset", () => {
    const settings: Settings = presetSettings("editorial");
    settings.ethiopic.lineHeight = 2.1;
    settings.ethiopic.fontId = "abyssinica-sil";
    settings.latin.letterSpacing = 0.01;
    settings.ratio = 1.333;
    settings.textAlign = "justify";
    const minimal = minimalOptions(settings);
    expect(minimal).toEqual({
      preset: "editorial",
      ethiopic: { family: "Abyssinica SIL", lineHeight: 2.1 },
      latin: { letterSpacing: 0.01 },
      fontSize: { ratio: 1.333 },
      textAlign: "justify",
    });
    expect(config(minimal)).toEqual(config(toOptions(settings)));
    expect(createTypography(minimal).toStylesheet()).toBe(
      createTypography(toOptions(settings)).toStylesheet(),
    );
  });

  it("write the code that creates the typography", () => {
    const settings = presetSettings("general-web");
    expect(createSnippet(settings)).toContain(
      'const typography = createTypography({ preset: "general-web" });',
    );
    settings.ethiopic.wordBreak = "break-all";
    settings.latin.emphasis = "bold";
    settings.titleAlign = "center";
    const snippet = createSnippet(settings);
    expect(snippet).toContain('import { createTypography } from "@ethiopic/typography";');
    expect(snippet).toContain(
      [
        "createTypography({",
        '  preset: "general-web",',
        '  ethiopic: { wordBreak: "break-all" },',
        '  latin: { emphasis: "bold" },',
        '  headings: { titleAlign: "center" },',
        "});",
      ].join("\n"),
    );
    expect(snippet).toContain("const css = typography.toStylesheet();");
  });

  it("convert spacing and find fonts", () => {
    expect(emValue("normal")).toBe(0);
    expect(emValue("0.02em")).toBe(0.02);
    expect(fontByFamily("Menbere")?.id).toBe("menbere");
    expect(fontByFamily("Nyala")).toBeUndefined();
    expect(() => fontById("nyala")).toThrow(/No web font/);
  });
});
