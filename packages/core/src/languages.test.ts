import { describe, expect, it } from "vitest";
import {
  BUILT_IN_LANGUAGES,
  createLanguageRegistry,
  getLanguageRegistry,
  validateLanguageDefinition,
} from "./languages.js";

const englishNames = new Intl.DisplayNames(["en"], { type: "language" });

describe("built-in languages", () => {
  it.each(BUILT_IN_LANGUAGES)("$id uses CLDR's English name and default script", (language) => {
    expect(language.name).toBe(englishNames.of(language.id));
    expect(new Intl.Locale(language.id).maximize().script).toBe(language.defaultScript);
  });

  it.each(BUILT_IN_LANGUAGES)("$id has a lang tag that resolves to Ethiopic script", (language) => {
    expect(new Intl.Locale(language.tag).maximize().script).toBe("Ethi");
    expect(language.tag === language.id).toBe(language.defaultScript === "Ethi");
  });

  it("takes native names from CLDR wherever the runtime has the locale", () => {
    for (const language of BUILT_IN_LANGUAGES) {
      const hasLocale = Intl.DateTimeFormat.supportedLocalesOf([language.id]).length > 0;
      if (!hasLocale) {
        // No CLDR data: leave the native name out rather than guess it.
        expect(language.nativeName, language.id).toBeUndefined();
        continue;
      }
      const ownName = new Intl.DisplayNames([language.id], { type: "language" }).of(language.id);
      expect(language.nativeName, language.id).toBe(ownName);
    }
  });

  it("passes validation and is frozen", () => {
    for (const language of BUILT_IN_LANGUAGES) {
      expect(validateLanguageDefinition(language), language.id).toEqual([]);
      expect(Object.isFrozen(language)).toBe(true);
    }
    expect(Object.isFrozen(BUILT_IN_LANGUAGES)).toBe(true);
  });
});

describe("validateLanguageDefinition", () => {
  it("reports each invalid field", () => {
    const issues = validateLanguageDefinition({
      id: "AM",
      name: "",
      nativeName: " ",
      tag: "am_ET",
      defaultScript: "ethi",
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "id",
      "name",
      "nativeName",
      "tag",
      "defaultScript",
    ]);
    expect(validateLanguageDefinition("am")[0]?.message).toBe('must be an object, got "am"');
  });

  it("requires the tag to belong to the language", () => {
    expect(
      validateLanguageDefinition({ id: "am", name: "Amharic", tag: "ti", defaultScript: "Ethi" }),
    ).toEqual([{ path: "tag", message: 'must start with the language code "am"' }]);
  });
});

describe("language registry", () => {
  it("holds the built-ins by default, or starts empty", () => {
    expect(createLanguageRegistry().list()).toEqual(BUILT_IN_LANGUAGES);
    expect(createLanguageRegistry({ builtIns: false }).size).toBe(0);
  });

  it("accepts custom languages, such as Sebat Bet Gurage", () => {
    const registry = createLanguageRegistry({ builtIns: false, onListenerError: () => {} });
    registry.register({ id: "sgw", name: "Sebat Bet Gurage", tag: "sgw", defaultScript: "Ethi" });
    expect(registry.getOrThrow("sgw").tag).toBe("sgw");
  });

  it("shares one default registry", () => {
    expect(getLanguageRegistry()).toBe(getLanguageRegistry());
    expect(getLanguageRegistry().get("am")?.nativeName).toBe("አማርኛ");
  });
});
