import { describeValue, EthiopicError } from "@ethiopic/core";
import { assertText, booleanOption, checkOptions } from "../internal.js";

// Ethiopic numerals (The Unicode Standard §19.1): no zero and no place value. A number is a
// sequence of powers of 100, each preceded by a coefficient of 2–99 written with a tens and a
// ones numeral: ፲፱፻፹፬ is 19 × 100 + 84 = 1984. ፻ (100) and ፼ (10,000) mark the powers.

const ONES = ["", "፩", "፪", "፫", "፬", "፭", "፮", "፯", "፰", "፱"];
const TENS = ["", "፲", "፳", "፴", "፵", "፶", "፷", "፸", "፹", "፺"];
const HUNDRED = "፻";
const TEN_THOUSAND = "፼";

/** One or more Ethiopic numerals, U+1369–U+137C. */
const NUMERAL_RUN = /[፩-፼]+/gu;

function invalidNumber(value: unknown): EthiopicError {
  return new EthiopicError(
    "INVALID_VALUE",
    `Ethiopic numerals can only write whole numbers from 1 up, got ${describeValue(value)}.` +
      (value === 0 || value === 0n ? " The system has no zero." : ""),
  );
}

/**
 * Writes a positive whole number in Ethiopic numerals, with the `ethiopic-numeric` algorithm of
 * CSS Counter Styles Level 3, which gives the same result as CLDR's `%ethiopic` rules.
 *
 * @param value A safe integer of at least 1, or a bigint of at least 1n for larger numbers.
 * @throws EthiopicError (`INVALID_VALUE`) for 0, negative numbers, fractions and unsafe integers.
 *
 * @example
 * formatEthiopicNumber(1984); // "፲፱፻፹፬"
 * formatEthiopicNumber(10000); // "፼"
 * formatEthiopicNumber(123456789012345678901234567890n); // bigints have no upper limit
 */
export function formatEthiopicNumber(value: number | bigint): string {
  if (typeof value === "bigint" ? value < 1n : !Number.isSafeInteger(value) || value < 1) {
    throw invalidNumber(value);
  }
  // Step numbers refer to the algorithm in CSS Counter Styles Level 3, §7.2 (ethiopic-numeric).
  if (value === 1 || value === 1n) return ONES[1] as string; // step 1
  const digits = value.toString();
  const groups: string[] = [];
  // Step 2–3: groups of two digits from the least significant, indexed from 0.
  for (let end = digits.length, index = 0; end > 0; end -= 2, index++) {
    const group = Number(digits.slice(Math.max(0, end - 2), end));
    const mostSignificant = end <= 2;
    const odd = index % 2 === 1;
    // Step 4: drop the digits of a zero group, and of a 1 that is most significant or odd.
    const dropDigits = group === 0 || (group === 1 && (mostSignificant || odd));
    let written = dropDigits ? "" : `${TENS[Math.floor(group / 10)]}${ONES[group % 10]}`;
    if (odd && group !== 0) written += HUNDRED; // step 6
    if (!odd && index > 0) written += TEN_THOUSAND; // step 7
    groups.unshift(written);
  }
  return groups.join(""); // step 8
}

/** How a run of numerals reads: `undefined` if it isn't a well-formed number. */
function evaluate(text: string): bigint | undefined {
  if (text === "") return undefined;
  let total = 0n;
  let pair = 0n;
  // What the last numeral was, to reject "፩፪" (two ones), "፲፳" (two tens), "፩፲" (ones before
  // tens) and "፻፻".
  let last: "none" | "ones" | "tens" | "hundred" | "ten-thousand" = "none";
  for (const character of text) {
    const codePoint = character.codePointAt(0) as number;
    if (codePoint >= 0x1369 && codePoint <= 0x1371) {
      if (last === "ones") return undefined;
      pair += BigInt(codePoint - 0x1368);
      last = "ones";
    } else if (codePoint >= 0x1372 && codePoint <= 0x137a) {
      if (last === "ones" || last === "tens") return undefined;
      pair += BigInt((codePoint - 0x1371) * 10);
      last = "tens";
    } else if (codePoint === 0x137b) {
      if (last === "hundred") return undefined;
      // ፻ multiplies the coefficient written since the last marker (1 if there is none).
      total += (pair === 0n ? 1n : pair) * 100n;
      pair = 0n;
      last = "hundred";
    } else if (codePoint === 0x137c) {
      // ፼ multiplies everything before it.
      total = (total + pair === 0n ? 1n : total + pair) * 10000n;
      pair = 0n;
      last = "ten-thousand";
    } else {
      return undefined;
    }
  }
  return total + pair;
}

export interface ParseEthiopicNumberOptions {
  /**
   * With `true` (the default), accept only the canonical spelling, the one
   * {@link formatEthiopicNumber} writes. With `false`, also accept other well-formed spellings,
   * such as ፩፻ for 100 (canonically ፻).
   */
  readonly strict?: boolean;
}

function parse(text: string, options: ParseEthiopicNumberOptions | undefined): bigint | undefined {
  assertText(text);
  checkOptions("Ethiopic number options", options, { strict: booleanOption });
  const value = evaluate(text);
  if (value === undefined) return undefined;
  if ((options?.strict ?? true) && formatEthiopicNumber(value) !== text) return undefined;
  return value;
}

/**
 * Reads a number written in Ethiopic numerals.
 *
 * @returns The value, or `undefined` if `text` isn't an Ethiopic number (or, by default, isn't
 *   written the canonical way).
 * @throws EthiopicError (`INVALID_VALUE`) if the value is larger than `Number.MAX_SAFE_INTEGER`;
 *   read such numbers with {@link parseEthiopicBigInt}.
 *
 * @example
 * parseEthiopicNumber("፲፱፻፹፬"); // 1984
 * parseEthiopicNumber("፩፻"); // undefined: canonically ፻
 * parseEthiopicNumber("፩፻", { strict: false }); // 100
 */
export function parseEthiopicNumber(
  text: string,
  options?: ParseEthiopicNumberOptions,
): number | undefined {
  const value = parse(text, options);
  if (value === undefined) return undefined;
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `${describeValue(text)} is larger than Number.MAX_SAFE_INTEGER: use parseEthiopicBigInt.`,
    );
  }
  return Number(value);
}

/** Like {@link parseEthiopicNumber}, for numbers of any size. */
export function parseEthiopicBigInt(
  text: string,
  options?: ParseEthiopicNumberOptions,
): bigint | undefined {
  return parse(text, options);
}

/** True if `text` is a number written in Ethiopic numerals the canonical way. */
export function isEthiopicNumber(text: string): boolean {
  return parse(text, undefined) !== undefined;
}

/** An Ethiopic number found in text by {@link findEthiopicNumbers}. */
export interface EthiopicNumberMatch {
  readonly text: string;
  /** Offset in the original text, in UTF-16 code units. */
  readonly index: number;
  /**
   * The value, read leniently (`strict: false`). `undefined` if the numerals don't form a number,
   * or the value is larger than `Number.MAX_SAFE_INTEGER` (read `text` with
   * {@link parseEthiopicBigInt}).
   */
  readonly value: number | undefined;
  /** Whether the number is written the canonical way. */
  readonly canonical: boolean;
}

/**
 * Finds every run of Ethiopic numerals in `text`.
 *
 * @example
 * findEthiopicNumbers("በ፲፱፻፹፬ ዓ.ም.");
 * // [{ text: "፲፱፻፹፬", index: 1, value: 1984, canonical: true }]
 */
export function findEthiopicNumbers(text: string): EthiopicNumberMatch[] {
  assertText(text);
  return [...text.matchAll(NUMERAL_RUN)].map((match) => {
    const value = evaluate(match[0]);
    const safe = value !== undefined && value <= BigInt(Number.MAX_SAFE_INTEGER);
    return Object.freeze({
      text: match[0],
      index: match.index,
      value: safe ? Number(value) : undefined,
      canonical: value !== undefined && formatEthiopicNumber(value) === match[0],
    });
  });
}

/**
 * Rewrites whole numbers in ASCII digits as Ethiopic numerals. Left as they are: 0, numbers with
 * leading zeros, and the parts of decimal and digit-grouped numbers (`3.5`, `1,000`), which
 * Ethiopic numerals can't write.
 *
 * @example
 * toEthiopicNumerals("በ2026 ዓ.ም."); // "በ፳፻፳፮ ዓ.ም."
 * toEthiopicNumerals("3.5 kg"); // "3.5 kg"
 */
export function toEthiopicNumerals(text: string): string {
  assertText(text);
  // Whole number tokens, decimals and digit groups included, so that only plain whole numbers
  // are rewritten. (No lookbehind: Safari before 16.4 can't parse it.)
  return text.replace(/[0-9]+(?:[.,][0-9]+)*/g, (token) =>
    /^[1-9][0-9]*$/.test(token) ? formatEthiopicNumber(BigInt(token)) : token,
  );
}

/**
 * Rewrites numbers in Ethiopic numerals with ASCII digits. Runs of numerals that don't form a
 * number are left as they are.
 *
 * @example
 * fromEthiopicNumerals("በ፲፱፻፹፬ ዓ.ም."); // "በ1984 ዓ.ም."
 */
export function fromEthiopicNumerals(text: string): string {
  assertText(text);
  return text.replace(NUMERAL_RUN, (run) => evaluate(run)?.toString() ?? run);
}
