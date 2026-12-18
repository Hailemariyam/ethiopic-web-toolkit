import { EthiopicError, ValidationError } from "@ethiopic/core";
import { describe, expect, it } from "vitest";
import { cldrEthiopic } from "../test-support/cldr-ethiopic-rbnf.js";
import {
  findEthiopicNumbers,
  formatEthiopicNumber,
  fromEthiopicNumerals,
  isEthiopicNumber,
  parseEthiopicBigInt,
  parseEthiopicNumber,
  toEthiopicNumerals,
} from "./numerals.js";

/** Deterministic pseudo-random bigints below `limit` (a linear congruential generator). */
function* samples(count: number, limit: bigint, seed = 20261218n): Generator<bigint> {
  let state = seed;
  for (let index = 0; index < count; index++) {
    state = (state * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
    // Spread the samples over every magnitude, not only the largest numbers.
    const digits = 1 + Number(state % BigInt(limit.toString().length));
    yield 1n + (((state >> 8n) % 10n ** BigInt(digits)) % (limit - 1n));
  }
}

describe("formatEthiopicNumber", () => {
  it("writes well-known numbers", () => {
    expect(formatEthiopicNumber(1)).toBe("፩");
    expect(formatEthiopicNumber(9)).toBe("፱");
    expect(formatEthiopicNumber(10)).toBe("፲");
    expect(formatEthiopicNumber(11)).toBe("፲፩");
    expect(formatEthiopicNumber(99)).toBe("፺፱");
    expect(formatEthiopicNumber(100)).toBe("፻");
    expect(formatEthiopicNumber(101)).toBe("፻፩");
    expect(formatEthiopicNumber(200)).toBe("፪፻");
    expect(formatEthiopicNumber(1984)).toBe("፲፱፻፹፬");
    expect(formatEthiopicNumber(2026)).toBe("፳፻፳፮");
    expect(formatEthiopicNumber(10000)).toBe("፼");
    expect(formatEthiopicNumber(1000000)).toBe("፻፼");
    expect(formatEthiopicNumber(100000000)).toBe("፼፼");
    expect(formatEthiopicNumber(100030000)).toBe("፼፫፼");
    expect(formatEthiopicNumber(12345678)).toBe("፲፪፻፴፬፼፶፮፻፸፰");
  });

  it("agrees with CLDR's %ethiopic rules for every number up to 100,000", () => {
    for (let value = 1n; value <= 100000n; value++) {
      if (formatEthiopicNumber(value) !== cldrEthiopic(value)) {
        expect(formatEthiopicNumber(value), String(value)).toBe(cldrEthiopic(value));
      }
    }
  });

  it("agrees with CLDR's %ethiopic rules for numbers of every size below 10¹⁸", () => {
    const limit = 10n ** 18n;
    const special = [
      10n ** 8n,
      10n ** 12n,
      10n ** 16n,
      10n ** 16n + 5n,
      limit - 1n,
      2n * 10n ** 17n,
    ];
    for (const value of [...special, ...samples(20000, limit)]) {
      expect(formatEthiopicNumber(value), String(value)).toBe(cldrEthiopic(value));
    }
  });

  it("writes numbers and bigints the same way, and bigints beyond any limit", () => {
    expect(formatEthiopicNumber(Number.MAX_SAFE_INTEGER)).toBe(
      formatEthiopicNumber(BigInt(Number.MAX_SAFE_INTEGER)),
    );
    expect(formatEthiopicNumber(1n)).toBe("፩");
    expect(formatEthiopicNumber(10n ** 40n)).toBe("፼".repeat(10));
  });

  it("refuses what Ethiopic numerals can't write", () => {
    expect(() => formatEthiopicNumber(0)).toThrow("The system has no zero.");
    expect(() => formatEthiopicNumber(0n)).toThrow("The system has no zero.");
    expect(() => formatEthiopicNumber(-5)).toThrow(EthiopicError);
    expect(() => formatEthiopicNumber(-5n)).toThrow(EthiopicError);
    expect(() => formatEthiopicNumber(1.5)).toThrow("whole numbers from 1 up, got 1.5");
    expect(() => formatEthiopicNumber(Number.MAX_SAFE_INTEGER + 1)).toThrow(EthiopicError);
    expect(() => formatEthiopicNumber(Number.NaN)).toThrow(EthiopicError);
    expect(() => formatEthiopicNumber("12" as unknown as number)).toThrow(EthiopicError);
  });
});

describe("parseEthiopicNumber", () => {
  it("reads every number it writes, up to 100,000 and beyond", () => {
    for (let value = 1; value <= 100000; value++) {
      if (parseEthiopicNumber(formatEthiopicNumber(value)) !== value) {
        expect(parseEthiopicNumber(formatEthiopicNumber(value)), String(value)).toBe(value);
      }
    }
    for (const value of samples(5000, 10n ** 30n)) {
      expect(parseEthiopicBigInt(formatEthiopicNumber(value))).toBe(value);
    }
  });

  it("accepts only the canonical spelling unless strict is false", () => {
    expect(parseEthiopicNumber("፩፻")).toBeUndefined();
    expect(parseEthiopicNumber("፩፻", { strict: false })).toBe(100);
    expect(parseEthiopicNumber("፩፼", { strict: false })).toBe(10000);
    expect(parseEthiopicNumber("፲፻", { strict: false })).toBe(1000);
    expect(parseEthiopicNumber("፲፻")).toBe(1000);
    expect(isEthiopicNumber("፲፱፻፹፬")).toBe(true);
    expect(isEthiopicNumber("፩፻")).toBe(false);
  });

  it("rejects text that isn't a well-formed number, even when lenient", () => {
    for (const text of ["", "፩፪", "፲፳", "፩፲", "፻፻", "፲a", "1984", "፲ ፱", "ሀ"]) {
      expect(parseEthiopicNumber(text, { strict: false }), text).toBeUndefined();
      expect(isEthiopicNumber(text), text).toBe(false);
    }
  });

  it("sends numbers beyond Number.MAX_SAFE_INTEGER to parseEthiopicBigInt", () => {
    const big = formatEthiopicNumber(10n ** 20n);
    expect(() => parseEthiopicNumber(big)).toThrow(/use parseEthiopicBigInt/);
    expect(parseEthiopicBigInt(big)).toBe(10n ** 20n);
    expect(parseEthiopicBigInt("፩፻")).toBeUndefined();
  });

  it("validates its arguments", () => {
    expect(() => parseEthiopicNumber(5 as unknown as string)).toThrow(EthiopicError);
    expect(() => parseEthiopicNumber("፩", { strict: "yes" } as unknown as object)).toThrow(
      ValidationError,
    );
    expect(() => parseEthiopicNumber("፩", { lenient: true } as unknown as object)).toThrow(
      /lenient: is not a known option/,
    );
  });
});

describe("numbers in text", () => {
  it("finds runs of Ethiopic numerals", () => {
    expect(findEthiopicNumbers("በ፲፱፻፹፬ ዓ.ም. ፩፻ ፩፪")).toEqual([
      { text: "፲፱፻፹፬", index: 1, value: 1984, canonical: true },
      { text: "፩፻", index: 12, value: 100, canonical: false },
      { text: "፩፪", index: 15, value: undefined, canonical: false },
    ]);
    const huge = formatEthiopicNumber(10n ** 20n);
    expect(findEthiopicNumbers(huge)).toEqual([
      { text: huge, index: 0, value: undefined, canonical: true },
    ]);
    expect(findEthiopicNumbers("no numerals")).toEqual([]);
  });

  it("rewrites whole ASCII numbers as Ethiopic numerals", () => {
    expect(toEthiopicNumerals("በ2026 ዓ.ም.")).toBe("በ፳፻፳፮ ዓ.ም.");
    expect(toEthiopicNumerals("1 2 10 100")).toBe("፩ ፪ ፲ ፻");
    expect(toEthiopicNumerals("ገጽ 12፣ 2026።")).toBe("ገጽ ፲፪፣ ፳፻፳፮።");
    expect(toEthiopicNumerals("123456789012345678901234567890")).toBe(
      formatEthiopicNumber(123456789012345678901234567890n),
    );
  });

  it("leaves numbers Ethiopic numerals can't write", () => {
    expect(toEthiopicNumerals("0")).toBe("0");
    expect(toEthiopicNumerals("007")).toBe("007");
    expect(toEthiopicNumerals("3.5 kg")).toBe("3.5 kg");
    expect(toEthiopicNumerals("1,000 birr")).toBe("1,000 birr");
    expect(toEthiopicNumerals("ends with 5.")).toBe("ends with ፭.");
  });

  it("matches the lookbehind expression it replaced, which Safari before 16.4 can't parse", () => {
    const original = /(?<![0-9]|[0-9][.,])[1-9][0-9]*(?![0-9]|[.,][0-9])/g;
    const alphabet = ["0", "1", "5", "9", ".", ",", " ", "x", "ሀ"];
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31);
    for (let sample = 0; sample < 5000; sample++) {
      const length = 1 + (next() % 10);
      const text = Array.from({ length }, () => alphabet[next() % alphabet.length]).join("");
      const expected = text.replace(original, (digits) => formatEthiopicNumber(BigInt(digits)));
      expect(toEthiopicNumerals(text), JSON.stringify(text)).toBe(expected);
    }
  });

  it("rewrites Ethiopic numbers with ASCII digits", () => {
    expect(fromEthiopicNumerals("በ፲፱፻፹፬ ዓ.ም.")).toBe("በ1984 ዓ.ም.");
    expect(fromEthiopicNumerals("፩፻ and ፩፪")).toBe("100 and ፩፪");
    expect(fromEthiopicNumerals(formatEthiopicNumber(10n ** 20n))).toBe("1" + "0".repeat(20));
    expect(() => fromEthiopicNumerals([] as unknown as string)).toThrow(EthiopicError);
    expect(() => toEthiopicNumerals({} as unknown as string)).toThrow(EthiopicError);
    expect(() => findEthiopicNumbers(1 as unknown as string)).toThrow(EthiopicError);
  });
});
