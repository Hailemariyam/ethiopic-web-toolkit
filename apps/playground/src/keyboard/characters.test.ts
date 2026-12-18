import { describe, expect, it } from "vitest";
import { describeCharacter, describeText } from "./characters.js";

describe("describeCharacter", () => {
  it("names the code point and its block", () => {
    expect(describeCharacter("ሰ")).toEqual({
      label: "ሰ",
      codePoint: "U+1230",
      block: "Ethiopic",
      named: false,
    });
    expect(describeCharacter("𞟠").block).toBe("Ethiopic Extended-B");
    expect(describeCharacter("ⶓ").block).toBe("Ethiopic Extended");
    expect(describeCharacter("a").block).toBe("Basic Latin");
    expect(describeCharacter("é").block).toBe("Other");
  });

  it("names invisible characters", () => {
    expect(describeCharacter(" ")).toMatchObject({ label: "space", named: true });
    expect(describeCharacter("\n")).toMatchObject({ label: "line feed", codePoint: "U+000A" });
  });
});

describe("describeText", () => {
  it("describes the end of the text and counts what it leaves out", () => {
    expect(describeText("")).toEqual({ characters: [], omitted: 0 });
    const result = describeText("ሰላም 𞟠", 3);
    expect(result.characters.map((info) => info.label)).toEqual(["ም", "space", "𞟠"]);
    expect(result.omitted).toBe(2);
  });
});
