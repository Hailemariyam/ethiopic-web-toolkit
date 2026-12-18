import {
  configure,
  createCoreConfig,
  createLanguageRegistry,
  getGlobalConfig,
  ValidationError,
} from "@ethiopic/core";
import { effectScope } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useEthiopicLanguage } from "./language.js";

afterEach(() => {
  getGlobalConfig().reset();
});

describe("useEthiopicLanguage", () => {
  it("follows the configured language, from anywhere", () => {
    const scope = effectScope();
    const { language, definition, tag, setLanguage } = scope.run(() => useEthiopicLanguage())!;
    expect([language.value, definition.value?.name, tag.value]).toEqual(["am", "Amharic", "am"]);
    configure({ language: "ti" });
    expect(definition.value?.name).toBe("Tigrinya");
    language.value = "om";
    expect([getGlobalConfig().get().language, tag.value]).toEqual(["om", "om-Ethi"]);
    setLanguage("om-Ethi");
    expect([definition.value?.id, tag.value]).toEqual(["om", "om-Ethi"]);
    setLanguage("sgw");
    expect([definition.value, tag.value]).toEqual([undefined, "sgw"]);
    expect(() => setLanguage("not a tag")).toThrow(ValidationError);
    scope.stop();
    // The subscription ended with the scope.
    configure({ language: "am" });
    expect(language.value).toBe("sgw");
  });

  it("uses another configuration and registry", () => {
    const config = createCoreConfig({ language: "sgw" });
    const registry = createLanguageRegistry({ builtIns: false });
    registry.register({ id: "sgw", name: "Sebat Bet Gurage", tag: "sgw", defaultScript: "Ethi" });
    const scope = effectScope();
    const { definition } = scope.run(() => useEthiopicLanguage({ config, registry }))!;
    expect(definition.value?.name).toBe("Sebat Bet Gurage");
    config.set({ language: "am" });
    expect(definition.value).toBeUndefined();
    scope.stop();
  });

  it("works outside a scope, without cleanup", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { language } = useEthiopicLanguage({ config: createCoreConfig() });
    expect(language.value).toBe("am");
    expect(warn).not.toHaveBeenCalled();
  });
});
