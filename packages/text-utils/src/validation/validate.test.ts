import { describe, expect, it } from "vitest";
import { validateEthiopicText } from "./validate.js";

const codes = (text: string) => validateEthiopicText(text).map((issue) => issue.code);

describe("validateEthiopicText", () => {
  it("finds nothing wrong with ordinary text", () => {
    expect(validateEthiopicText("")).toEqual([]);
    expect(validateEthiopicText("ሰላም፡ዓለም። Hello, 2026!\n\tሰ፟ላም \u{1e7e0}")).toEqual([]);
    expect(validateEthiopicText("ሰ፡ለ")).toEqual([]); // one wordspace
    expect(validateEthiopicText("ሀ፡፡፡ለ")).toEqual([]); // three are not a full stop
    expect(validateEthiopicText(" ፟")).toEqual([]); // a mark on a space is a valid sequence
  });

  it("reports each problem with its position, code point and severity", () => {
    expect(validateEthiopicText("ሰላም\ud800")).toEqual([
      {
        code: "lone-surrogate",
        severity: "error",
        index: 3,
        length: 1,
        codePoint: 0xd800,
        message: "U+D800 is half of a surrogate pair, not a character.",
      },
    ]);
    const [unassigned] = validateEthiopicText("ab቉");
    expect(unassigned).toMatchObject({
      code: "unassigned-ethiopic",
      severity: "warning",
      index: 2,
    });
    expect(unassigned?.message).toBe(
      "U+1249 is in an Ethiopic block but unassigned in Unicode 17.0.",
    );
    expect(Object.isFrozen(unassigned)).toBe(true);
  });

  it("recognises every kind of issue", () => {
    expect(codes("￿ ﷐ \u{1fffe}")).toEqual(["noncharacter", "noncharacter", "noncharacter"]);
    expect(codes("\u{1e7ff}")).toEqual(["unassigned-ethiopic"]);
    expect(codes(" \u{f0000}")).toEqual(["private-use", "private-use"]);
    expect(codes("a\u0007b\u0085")).toEqual(["control", "control"]);
    expect(codes("\r\n\t")).toEqual([]);
    expect(codes("፟ሰ")).toEqual(["defective-combining-sequence"]);
    expect(codes("ሰ\ń")).toEqual(["defective-combining-sequence"]);
    expect(codes("ሰላም፡፡")).toEqual(["split-full-stop"]);
  });

  it("measures astral characters in UTF-16 code units", () => {
    const [issue] = validateEthiopicText("\u{1e7e0}\u{f0000}");
    expect(issue).toMatchObject({ code: "private-use", index: 2, length: 2, codePoint: 0xf0000 });
  });

  it("keeps marks on a base valid, and reports each mark that has none", () => {
    expect(codes("ሰ፟፝")).toEqual([]);
    expect(codes("፟፝")).toEqual(["defective-combining-sequence", "defective-combining-sequence"]);
  });

  it("locates two wordspaces in the middle and at the end", () => {
    const issues = validateEthiopicText("ሀ፡፡ለ፡፡");
    expect(issues.map((issue) => [issue.code, issue.index, issue.length, issue.severity])).toEqual([
      ["split-full-stop", 1, 2, "info"],
      ["split-full-stop", 4, 2, "info"],
    ]);
  });

  it("rejects input that isn't a string", () => {
    expect(() => validateEthiopicText(undefined as unknown as string)).toThrow(/must be a string/);
  });
});
