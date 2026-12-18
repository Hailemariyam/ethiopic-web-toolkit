import { EthiopicError, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { analyzeScripts, getScriptRuns } from "./scripts.js";

describe("getScriptRuns", () => {
  it("splits mixed Ethiopic and Latin text", () => {
    expect(getScriptRuns("ሰላም hello ዓለም")).toEqual([
      { script: "ethiopic", text: "ሰላም ", index: 0 },
      { script: "latin", text: "hello ", index: 4 },
      { script: "ethiopic", text: "ዓለም", index: 10 },
    ]);
  });

  it("joins shared characters to the run before them, or at the start to the run after", () => {
    const runs = getScriptRuns("(ሰላም) hello, ዓለም!");
    expect(runs.map((run) => run.text)).toEqual(["(ሰላም) ", "hello, ", "ዓለም!"]);
    expect(runs.map((run) => run.script)).toEqual(["ethiopic", "latin", "ethiopic"]);
  });

  it("recognises other scripts, astral characters and text without letters", () => {
    expect(getScriptRuns("ሰላም Привет")).toEqual([
      { script: "ethiopic", text: "ሰላም ", index: 0 },
      { script: "other", text: "Привет", index: 4 },
    ]);
    expect(getScriptRuns("a\u{1e7e0}b")).toEqual([
      { script: "latin", text: "a", index: 0 },
      { script: "ethiopic", text: "\u{1e7e0}", index: 1 },
      { script: "latin", text: "b", index: 3 },
    ]);
    expect(getScriptRuns("2026 — !")).toEqual([{ script: "common", text: "2026 — !", index: 0 }]);
    expect(getScriptRuns("")).toEqual([]);
  });

  it("gives the runs the language configured for their script", () => {
    const runs = getScriptRuns("ሰላም hello 42", { languages: { ethiopic: "am", latin: "en" } });
    expect(runs).toEqual([
      { script: "ethiopic", text: "ሰላም ", index: 0, lang: "am" },
      { script: "latin", text: "hello 42", index: 4, lang: "en" },
    ]);
    expect(getScriptRuns("!", { languages: { ethiopic: "am" } })[0]).not.toHaveProperty("lang");
    expect(
      getScriptRuns("ሰላም", {
        languages: { ethiopic: undefined } as unknown as { ethiopic: string },
      })[0],
    ).not.toHaveProperty("lang");
    expect(Object.isFrozen(runs[0])).toBe(true);
  });

  it("rejects invalid options", () => {
    expect(() => getScriptRuns("x", { languages: { ethiopic: "not a tag!" } })).toThrow(
      ValidationError,
    );
    expect(() =>
      getScriptRuns("x", { languages: { greek: "el" } as unknown as { latin: string } }),
    ).toThrow(/languages.greek: is not a script/);
    expect(() => getScriptRuns("x", { languages: "am" as unknown as { latin: string } })).toThrow(
      /languages: must be an object/,
    );
    expect(() => getScriptRuns("x", { lang: "am" } as unknown as object)).toThrow(
      /lang: is not a known option/,
    );
    expect(() => getScriptRuns("x", "am" as unknown as object)).toThrow(/must be an object/);
    expect(() => getScriptRuns(1 as unknown as string)).toThrow(EthiopicError);
  });
});

describe("analyzeScripts", () => {
  it("counts characters per script", () => {
    expect(analyzeScripts("ሰላም hi")).toEqual({
      ethiopic: 3,
      latin: 2,
      other: 0,
      common: 1,
      dominant: "ethiopic",
      ethiopicRatio: 0.6,
    });
  });

  it("reports no dominant script for a tie or for text without letters", () => {
    expect(analyzeScripts("ሰላ hi").dominant).toBeUndefined();
    expect(analyzeScripts("123 !")).toMatchObject({ dominant: undefined, ethiopicRatio: 0 });
    expect(analyzeScripts("")).toMatchObject({ common: 0, dominant: undefined });
    expect(analyzeScripts("Привет ሰ").dominant).toBe("other");
  });
});
