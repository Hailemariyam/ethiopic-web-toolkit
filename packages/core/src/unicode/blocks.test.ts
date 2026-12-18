import { describe, expect, it } from "vitest";
import {
  ETHIOPIC_BLOCKS,
  ETHIOPIC_RANGES,
  getEthiopicBlock,
  isEthiopicCodePoint,
} from "./blocks.js";
import { countCodePoints } from "./ranges.js";

const ETHIOPIC_SCRIPT = /^\p{Script=Ethiopic}$/u;
const UNASSIGNED = /^\p{General_Category=Unassigned}$/u;

/** Every Script=Ethiopic code point, according to the JavaScript engine's Unicode data. */
function engineEthiopicCodePoints(): number[] {
  const found: number[] = [];
  for (let codePoint = 0; codePoint <= 0x10ffff; codePoint++) {
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) continue;
    if (ETHIOPIC_SCRIPT.test(String.fromCodePoint(codePoint))) found.push(codePoint);
  }
  return found;
}

describe("Ethiopic Unicode data", () => {
  it("matches the engine's Script=Ethiopic repertoire exactly", () => {
    const fromTable = ETHIOPIC_RANGES.flatMap(({ start, end }) =>
      Array.from({ length: end - start + 1 }, (_, offset) => start + offset),
    );
    expect(fromTable).toEqual(engineEthiopicCodePoints());
    expect(countCodePoints(ETHIOPIC_RANGES)).toBe(523);
  });

  it("keeps the ranges sorted, disjoint and non-adjacent", () => {
    ETHIOPIC_RANGES.forEach((range, index) => {
      expect(range.start).toBeLessThanOrEqual(range.end);
      const next = ETHIOPIC_RANGES[index + 1];
      if (next) expect(next.start).toBeGreaterThan(range.end + 1);
    });
  });

  it("records each block's assigned count, and every range falls inside a block", () => {
    for (const block of ETHIOPIC_BLOCKS) {
      let assigned = 0;
      for (let codePoint = block.start; codePoint <= block.end; codePoint++) {
        if (!UNASSIGNED.test(String.fromCodePoint(codePoint))) assigned++;
      }
      expect(assigned, block.name).toBe(block.assigned);
    }
    for (const range of ETHIOPIC_RANGES) {
      expect(getEthiopicBlock(range.start)).toBe(getEthiopicBlock(range.end));
      expect(getEthiopicBlock(range.start)).toBeDefined();
    }
    expect(ETHIOPIC_BLOCKS.reduce((total, block) => total + block.assigned, 0)).toBe(523);
  });

  it("classifies code points", () => {
    expect(isEthiopicCodePoint(0x1200)).toBe(true); // ሀ
    expect(isEthiopicCodePoint(0x1362)).toBe(true); // ። full stop
    expect(isEthiopicCodePoint(0x1369)).toBe(true); // ፩ digit one
    expect(isEthiopicCodePoint(0x1e7e0)).toBe(true); // Extended-B, outside the BMP
    expect(isEthiopicCodePoint(0x1249)).toBe(false); // unassigned inside the Ethiopic block
    expect(isEthiopicCodePoint(0x41)).toBe(false); // A
    expect(isEthiopicCodePoint(0x1e7ff)).toBe(false); // last, unassigned code point of Extended-B
  });

  it("finds the block of a code point, assigned or not", () => {
    expect(getEthiopicBlock(0x1249)?.id).toBe("ethiopic");
    expect(getEthiopicBlock(0x1390)?.name).toBe("Ethiopic Supplement");
    expect(getEthiopicBlock(0x2d80)?.id).toBe("ethiopic-extended");
    expect(getEthiopicBlock(0xab2f)?.id).toBe("ethiopic-extended-a");
    expect(getEthiopicBlock(0x1e7e0)?.id).toBe("ethiopic-extended-b");
    expect(getEthiopicBlock(0x11ff)).toBeUndefined();
  });

  it("freezes the tables", () => {
    expect(Object.isFrozen(ETHIOPIC_BLOCKS)).toBe(true);
    expect(Object.isFrozen(ETHIOPIC_BLOCKS[0])).toBe(true);
    expect(Object.isFrozen(ETHIOPIC_RANGES)).toBe(true);
    expect(Object.isFrozen(ETHIOPIC_RANGES[0])).toBe(true);
  });
});
