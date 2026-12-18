import {
  configure,
  createCoreConfig,
  createLanguageRegistry,
  getGlobalConfig,
  ValidationError,
} from "@ethiopic/core";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { EthiopicLanguage, UseEthiopicLanguageOptions } from "./language.js";
import { useEthiopicLanguage } from "./language.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let renders = 0;
let latest: EthiopicLanguage;

function Show(props: { options?: UseEthiopicLanguageOptions }) {
  renders += 1;
  latest = useEthiopicLanguage(props.options);
  return createElement("p", { lang: latest.tag }, latest.definition?.name ?? "?");
}

beforeEach(() => {
  renders = 0;
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  getGlobalConfig().reset();
});

describe("useEthiopicLanguage", () => {
  it("reads the configured language and its definition", () => {
    act(() => root.render(createElement(Show)));
    expect(latest.language).toBe("am");
    expect(latest.definition?.name).toBe("Amharic");
    expect(container.innerHTML).toBe('<p lang="am">Amharic</p>');
  });

  it("re-renders when the language changes, from anywhere", () => {
    act(() => root.render(createElement(Show)));
    act(() => configure({ language: "ti" }));
    expect(container.innerHTML).toBe('<p lang="ti">Tigrinya</p>');
    act(() => latest.setLanguage("om"));
    // Oromo written in Ethiopic needs the script subtag in lang attributes.
    expect(latest.tag).toBe("om-Ethi");
    act(() => latest.setLanguage("om-Ethi"));
    expect([latest.language, latest.definition?.id, latest.tag]).toEqual([
      "om-Ethi",
      "om",
      "om-Ethi",
    ]);
    const count = renders;
    act(() => configure({ keyboard: { enabled: false } }));
    expect(renders).toBe(count);
  });

  it("keeps an unknown language as its own tag", () => {
    act(() => root.render(createElement(Show)));
    act(() => latest.setLanguage("sgw"));
    expect([latest.definition, latest.tag]).toEqual([undefined, "sgw"]);
    expect(() => latest.setLanguage("not a tag")).toThrow(ValidationError);
  });

  it("uses another configuration and registry", () => {
    const config = createCoreConfig({ language: "sgw" });
    const registry = createLanguageRegistry({ builtIns: false });
    registry.register({ id: "sgw", name: "Sebat Bet Gurage", tag: "sgw", defaultScript: "Ethi" });
    act(() => root.render(createElement(Show, { options: { config, registry } })));
    expect(latest.definition?.name).toBe("Sebat Bet Gurage");
    act(() => config.set({ language: "am" }));
    expect(latest.definition).toBeUndefined();
    expect(getGlobalConfig().get().language).toBe("am");
  });
});
