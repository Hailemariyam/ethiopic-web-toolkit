import { EthiopicError, getLanguageRegistry, ValidationError } from "@ethiopic/core";
import { ETHIOPIC_SYSTEM_FALLBACKS } from "@ethiopic/fonts";
import { describe, expect, it } from "vitest";

import {
  createPresetRegistry,
  createTypography,
  createTypographyCss,
  DEFAULT_PRESET,
  defaultEthiopicLanguages,
  scriptForLanguage,
} from "../index.js";

const SRS_EXAMPLE = {
  latin: { family: "Inter", weight: 400 },
  ethiopic: { family: "Noto Sans Ethiopic", weight: 400 },
  lineHeight: { ethiopic: 1.8, latin: 1.5 },
} as const;

describe("createTypography", () => {
  it("produces the SRS example variables", () => {
    const css = createTypography(SRS_EXAMPLE).toCss();
    const fallbacks = ETHIOPIC_SYSTEM_FALLBACKS.map((name) => `"${name}"`).join(", ");
    // The SRS example output, plus the system Ethiopic fallbacks of the default preset and the
    // other script's family before the generic one (see fontStackFor).
    expect(css).toContain(
      `--ethiopic-font-family: "Noto Sans Ethiopic", ${fallbacks}, "Inter", sans-serif;`,
    );
    expect(css).toContain(
      `--latin-font-family: "Inter", "Noto Sans Ethiopic", ${fallbacks}, sans-serif;`,
    );
    expect(css).toContain("--ethiopic-line-height: 1.8;");
    expect(css).toContain("--latin-line-height: 1.5;");
    expect(css.startsWith(":root {\n")).toBe(true);
    expect(css.indexOf("--ethiopic-font-family")).toBeLessThan(css.indexOf("--latin-font-family"));
  });

  it("starts from the general-web preset", () => {
    const { config } = createTypography();
    expect(DEFAULT_PRESET).toBe("general-web");
    expect(config.preset).toBe("general-web");
    expect(config.ethiopic.family).toBe("Noto Sans Ethiopic");
    expect(config.latin.family).toBe("Noto Sans Ethiopic");
    expect(config.ethiopic.lineHeight).toBe(1.8);
    expect(config.latin.lineHeight).toBe(1.5);
    expect(config.fontSize.steps.base).toBe("1rem");
    expect(config.fontSize.headings.h1).toBe(config.fontSize.steps["4xl"]);
    expect(config.titleAlign).toBe("start");
    expect(config.textAlign).toBe("start");
    expect(config.measure).toBeUndefined();
  });

  it("returns frozen configurations", () => {
    const typography = createTypography();
    expect(Object.isFrozen(typography)).toBe(true);
    expect(Object.isFrozen(typography.config)).toBe(true);
    expect(Object.isFrozen(typography.config.ethiopic.fallbacks)).toBe(true);
    expect(Object.isFrozen(typography.config.fontSize.steps)).toBe(true);
    expect(Object.isFrozen(typography.warnings)).toBe(true);
  });

  it("lets options win over the preset, merging nested settings", () => {
    const { config } = createTypography({
      preset: "government-documents",
      ethiopic: { headings: { weight: 600 } },
      fontSize: { ratio: 1.2 },
    });
    expect(config.ethiopic.headings).toEqual({ weight: 600, lineHeight: 1.45 });
    expect(config.fontSize).toMatchObject({ base: 1.125, ratio: 1.2 });
    // Untouched preset values stay.
    expect(config.ethiopic.emphasis).toBe("bold");
    expect(config.ethiopic.synthesis).toEqual({ weight: true, style: false });
    expect(config.titleAlign).toBe("center");
  });

  it("replaces arrays instead of merging them", () => {
    const { config } = createTypography({ ethiopic: { fallbacks: ["Nyala"] } });
    expect(config.ethiopic.fallbacks).toEqual(["Nyala"]);
  });

  it("accepts one value for both scripts or a value per script", () => {
    const both = createTypography({ lineHeight: 1.6, letterSpacing: 0.01 }).config;
    expect([both.ethiopic.lineHeight, both.latin.lineHeight]).toEqual([1.6, 1.6]);
    expect(both.ethiopic.letterSpacing).toBe("0.01em");

    const one = createTypography({ wordSpacing: { ethiopic: "0.1em" } }).config;
    expect(one.ethiopic.wordSpacing).toBe("0.1em");
    expect(one.latin.wordSpacing).toBe("normal");

    const block = createTypography({ ethiopic: { lineHeight: 2 } }).config;
    expect(block.ethiopic.lineHeight).toBe(2);
  });

  it("lets top-level options win over a preset's per-script values", () => {
    const { config } = createTypography({ preset: "educational", lineHeight: { ethiopic: 1.7 } });
    expect(config.ethiopic.lineHeight).toBe(1.7);
    expect(config.latin.lineHeight).toBe(1.6);
  });

  it("takes the generic family of a catalog font", () => {
    const serif = createTypography({ ethiopic: { family: "Abyssinica SIL" } }).config.ethiopic;
    expect(serif.generic).toBe("serif");
    const mono = createTypography({ latin: { family: "hibur mono" } }).config.latin;
    expect(mono.generic).toBe("monospace");
    // Fontsource's name for the variable font is recognized too.
    const variable = createTypography({
      preset: "editorial",
      ethiopic: { family: "Noto Sans Ethiopic Variable" },
    }).config.ethiopic;
    expect(variable.generic).toBe("sans-serif");
    // A display font has no matching generic family: the preset's stays.
    const display = createTypography({ ethiopic: { family: "Agbalumo" } }).config.ethiopic;
    expect(display.generic).toBe("sans-serif");
    // An explicit generic wins, and an unknown family keeps the preset's.
    expect(
      createTypography({ ethiopic: { family: "Abyssinica SIL", generic: "system-ui" } }).config
        .ethiopic.generic,
    ).toBe("system-ui");
    expect(createTypography({ latin: { family: "Inter" } }).config.latin.generic).toBe(
      "sans-serif",
    );
  });

  it("trims family names", () => {
    const { config } = createTypography({ latin: { family: "  Inter ", fallbacks: [" Arial"] } });
    expect(config.latin.family).toBe("Inter");
    expect(config.latin.fallbacks).toEqual(["Arial"]);
  });

  it("throws a ValidationError listing every invalid option", () => {
    let error: unknown;
    try {
      createTypography({
        ethiopic: { weight: 0, lineHeight: 0.5 },
        fontSize: { base: 9 },
      } as never);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).issues.map((issue) => issue.path)).toEqual([
      "ethiopic.weight",
      "ethiopic.lineHeight",
      "fontSize.base",
    ]);
  });

  it("throws UNKNOWN_ID for an unknown preset", () => {
    expect(() => createTypography({ preset: "newspaper" })).toThrow(EthiopicError);
    expect(() => createTypography({ preset: "newspaper" })).toThrow(/Unknown typography preset/);
  });

  it("uses presets from the registry it is given", () => {
    const presets = createPresetRegistry({ builtIns: false });
    presets.register({
      id: "tight",
      name: "Tight",
      description: "A test preset.",
      options: { lineHeight: 1.3 },
      rationale: [],
    });
    expect(createTypography({ preset: "tight" }, { presets }).config.latin.lineHeight).toBe(1.3);
    expect(() => createTypography({}, { presets })).toThrow(
      /Unknown typography preset "general-web"/,
    );
  });

  it("warns about weights a catalog font doesn't have", () => {
    const abyssinica = createTypography({ ethiopic: { family: "Abyssinica SIL" } });
    expect(abyssinica.warnings).toEqual([
      "Abyssinica SIL has no weight 700: browsers will use the nearest weight or fake bold for ethiopic text.",
    ]);
    const noSynthesis = createTypography({
      ethiopic: { family: "Abyssinica SIL", synthesis: { weight: false }, weight: 300 },
    });
    expect(noSynthesis.warnings).toEqual([
      "Abyssinica SIL has no weight 300: browsers will use the nearest weight for ethiopic text.",
      "Abyssinica SIL has no weight 700 and weight synthesis is off: ethiopic bold text will use the nearest weight.",
    ]);
    // Variable fonts cover their whole weight axis; fonts outside the catalog aren't checked.
    expect(
      createTypography({ ethiopic: { weight: 350 }, latin: { family: "Inter" } }).warnings,
    ).toEqual([]);
    // System fonts have no measured weights to check.
    expect(createTypography({ ethiopic: { family: "Nyala", weight: 300 } }).warnings).toEqual([]);
  });

  it("warns about justified text", () => {
    const [warning] = createTypography({ textAlign: "justify" }).warnings;
    expect(warning).toMatch(/WCAG 2\.2 SC 1\.4\.8/);
    expect(warning).toMatch(/ELReq §3\.3\.6/);
  });

  it("only generates CSS from configurations it made", () => {
    const { config } = createTypography();
    const forged = { ...config, languages: ["am) } body { color: red"] };
    expect(() => createTypographyCss(forged)).toThrow(/made by createTypography/);
    expect(() => createTypographyCss(null as never)).toThrow(EthiopicError);
    expect(createTypographyCss(config)).toContain("--ethiopic-font-family");
  });
});

describe("languages", () => {
  it("defaults to the core registry's languages and und-Ethi", () => {
    const languages = defaultEthiopicLanguages();
    expect(languages).toEqual(["am", "ti", "gez", "tig", "byn", "om-Ethi", "und-Ethi"]);
    expect(createTypography().config.languages).toEqual(languages);
  });

  it("includes languages registered by the application", () => {
    const registry = getLanguageRegistry();
    registry.register({ id: "sgw", name: "Sebat Bet Gurage", tag: "sgw", defaultScript: "Ethi" });
    try {
      expect(defaultEthiopicLanguages()).toContain("sgw");
      expect(createTypography().scriptFor("sgw-ET")).toBe("ethiopic");
    } finally {
      registry.unregister("sgw");
    }
  });

  it("keeps the languages given as written, without repeats", () => {
    const { config } = createTypography({ languages: ["am", "AM", "ti-ER", "amh"] });
    expect(config.languages).toEqual(["am", "ti-ER", "amh"]);
  });

  it("decides the script of a language as the stylesheet does", () => {
    const languages = defaultEthiopicLanguages();
    const cases: [string, "ethiopic" | "latin"][] = [
      ["am", "ethiopic"],
      ["am-ET", "ethiopic"],
      ["AM-et", "ethiopic"],
      ["ti-ER", "ethiopic"],
      ["gez", "ethiopic"],
      ["om-Ethi", "ethiopic"],
      ["om-Ethi-ET", "ethiopic"],
      ["und-Ethi", "ethiopic"],
      // Romanized Amharic, Latin-script Oromo and other languages get the Latin settings.
      ["am-Latn", "latin"],
      ["am-Latn-ET", "latin"],
      ["om", "latin"],
      ["en", "latin"],
      ["ar", "latin"],
      // CSS can't match a script subtag alone, so neither does this.
      ["sgw-Ethi", "latin"],
      // Browsers don't map aliases: :lang(am) doesn't match "amh" (canonically "am").
      ["amh", "latin"],
    ];
    for (const [tag, script] of cases) {
      expect(scriptForLanguage(tag, languages), tag).toBe(script);
    }
  });

  it("rejects malformed tags", () => {
    expect(() => scriptForLanguage("not a tag", ["am"])).toThrow(EthiopicError);
    expect(() => createTypography().scriptFor("")).toThrow(/not a well-formed BCP 47/);
  });
});

describe("styles for code", () => {
  it("gives the CSS of each script context", () => {
    const typography = createTypography(SRS_EXAMPLE);
    const ethiopic = typography.styleFor("ethiopic");
    expect(ethiopic).toMatchObject({
      script: "ethiopic",
      fontWeight: 400,
      fontWeightBold: 700,
      lineHeight: 1.8,
      letterSpacing: "normal",
      wordSpacing: "normal",
      wordBreak: "normal",
    });
    expect(ethiopic.fontFamily).toBe(typography.fontStack("ethiopic"));
    expect(ethiopic.fontFamily.startsWith('"Noto Sans Ethiopic", ')).toBe(true);
    expect(typography.styleForLanguage("am-ET")).toEqual(ethiopic);
    expect(typography.styleForLanguage("en").script).toBe("latin");
    expect(typography.styleForLanguage("en").fontFamily.startsWith('"Inter", ')).toBe(true);
  });

  it("puts each family in a stack once", () => {
    const stack = createTypography().fontStack("latin");
    expect(stack).toBe(
      `"Noto Sans Ethiopic", ${ETHIOPIC_SYSTEM_FALLBACKS.map((name) => `"${name}"`).join(", ")}, sans-serif`,
    );
  });
});
