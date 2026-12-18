import type { KeyRule, RuleLayoutDefinition } from "../rules/types.js";

// The Amharic mnemonic layout reproduces the typing behaviour of the Geʾez Frontier Foundation's
// Amharic keyboard, version 3.3 for KeymanWeb (MIT licence), which implements the GFF's
// "Principles and Specification for Mnemonic Ethiopic Keyboards". The rules below are written
// from that behaviour, not copied: see standards/keyboard-layouts/amharic-mnemonic.md for each
// rule's source and the reference fixtures that check it.

/** The seven orders, as offsets from a family's first-order letter (Unicode's arrangement). */
const ORDER = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6 };

/**
 * First-order letters of the families the layout composes, in the reference keyboard's order.
 * Unicode places each family's seven orders at consecutive code points. ቐ, ጘ and 𞟠 aren't
 * Amharic and have no key, but text pasted in with them still composes, as in the reference.
 */
const FAMILIES = [..."ሀለሐ𞟠መሠረሰሸቀቐበቨተቸኀነኘከኸወዐዘዠየደጀገጘጠጨጰጸፀፈፐ"];

/** The family each key types, as its sixth-order letter (the key alone). */
const CONSONANT_KEYS: Readonly<Record<string, string>> = {
  h: "ሀ",
  l: "ለ",
  L: "ለ",
  H: "ሐ",
  m: "መ",
  M: "መ",
  r: "ረ",
  R: "ረ",
  s: "ሰ",
  x: "ሸ",
  X: "ሸ",
  q: "ቀ",
  Q: "ቀ",
  b: "በ",
  B: "በ",
  v: "ቨ",
  V: "ቨ",
  t: "ተ",
  c: "ቸ",
  n: "ነ",
  N: "ኘ",
  k: "ከ",
  K: "ኸ",
  w: "ወ",
  W: "ወ",
  z: "ዘ",
  Z: "ዠ",
  y: "የ",
  Y: "የ",
  d: "ደ",
  D: "ደ",
  j: "ጀ",
  J: "ጀ",
  g: "ገ",
  G: "ገ",
  T: "ጠ",
  C: "ጨ",
  P: "ጰ",
  S: "ጸ",
  f: "ፈ",
  F: "ፈ",
  p: "ፐ",
};

/** A second strike of the same key gives the less frequent homophone (spec §3.1.1). */
const DOUBLE_STRIKES: readonly (readonly [family: string, key: string, result: string])[] = [
  ["ሰ", "s", "ሠ"],
  ["ሀ", "h", "ኀ"],
  ["ጸ", "S", "ፀ"],
];

/** Vowel keys, case-insensitive (spec §3.1.2), and the order each gives after a sixth. */
const VOWELS = {
  e: ORDER.first,
  u: ORDER.second,
  i: ORDER.third,
  a: ORDER.fourth,
  o: ORDER.seventh,
} as const;

/**
 * Families whose second order plus `a` gives a labialized fourth (ʷa). Most have it right after
 * the seventh order; the exceptions use another family's letter, as the reference does.
 */
const LABIALIZED_A: readonly string[] = [..."ሀለሐመሠረሰሸቀበቨተቸኀነኘከዘዠደጀገጠጨጰጸፀፈፐ"];
const LABIALIZED_A_EXCEPTIONS: Readonly<Record<string, string>> = {
  ሀ: "ኋ",
  ቀ: "ቋ",
  ኀ: "ኋ",
  ከ: "ኳ",
  ገ: "ጓ",
  ፀ: "ጿ",
};

/**
 * Labiovelar series: second order plus a vowel gives ʷə, ʷu, ʷi or ʷa, and ʷi plus `e` gives ʷe.
 * Keyed by the second-order letter that starts them. ሁ borrows ኀ's series, as in the reference.
 */
const LABIOVELARS: Readonly<
  Record<string, readonly [we: string, wu: string, wi: string, wa: string, wee: string]>
> = {
  ሁ: ["ኈ", "ኍ", "ኊ", "ኋ", "ኌ"],
  ኁ: ["ኈ", "ኍ", "ኊ", "ኋ", "ኌ"],
  ኩ: ["ኰ", "ኵ", "ኲ", "ኳ", "ኴ"],
  ቁ: ["ቈ", "ቍ", "ቊ", "ቋ", "ቌ"],
  ጉ: ["ጐ", "ጕ", "ጒ", "ጓ", "ጔ"],
  ቑ: ["ቘ", "ቝ", "ቚ", "ቛ", "ቜ"],
  ኹ: ["ዀ", "ዅ", "ዂ", "ዃ", "ዄ"],
  ጙ: ["ⶓ", "ⶖ", "ⶔ", "ጟ", "ⶕ"],
};

/** ʷi letters after which an apostrophe stops composition (the reference lists only these). */
const LABIOVELAR_I_STOPS = [..."ኊኲቊጒ"];

/** Lone vowels typed on their own, and the chains that further strikes walk (spec §3.1.3). */
const LONE_VOWELS = { a: "አ", u: "ኡ", i: "ኢ", e: "እ", o: "ኦ" } as const;
const VOWEL_CHAINS: readonly (readonly [
  before: string,
  vowel: keyof typeof VOWELS,
  output: string,
])[] = [
  ["አ", "e", "ኧ"],
  ["እ", "u", "ኡ"],
  ["እ", "i", "ኢ"],
  ["እ", "a", "ኣ"],
  ["ኢ", "e", "ኤ"],
  ["እ", "o", "ኦ"],
  ["እ", "e", "ዕ"],
  ["ዒ", "e", "ዔ"],
  ["ኡ", "u", "ዑ"],
  ["ኢ", "i", "ዒ"],
  ["ኦ", "o", "ዖ"],
  // The four Amharic letters for "a", in order of frequency: አ ዓ ዐ ኣ.
  ["አ", "a", "ዓ"],
  ["ዓ", "a", "ዐ"],
  ["ዐ", "a", "ኣ"],
];
/** Lone vowels after which an apostrophe stops composition. */
const LONE_VOWEL_STOPS = [..."አኡኢእኦኤ"];

/** Punctuation: each further strike walks the chain, ending at the keyboard's own character. */
const PUNCTUATION: readonly (readonly [before: string, key: string, output: string])[] = [
  ["", ":", "፡"],
  ["፡", ":", "።"],
  ["፡", "-", "፦"],
  ["፡", "+", "፠"],
  ["፡", "#", "፨"],
  ["።", ":", ":"],
  [":", ":", "፡"],
  ["", ",", "፣"],
  ["፣", ",", "፥"],
  ["፥", ",", ","],
  [",", ",", "፣"],
  ["", ";", "፤"],
  ["፤", ";", ";"],
  [";", ";", "፤"],
  ["", "<", "‹"],
  ["", ">", "›"],
  ["‹", "<", "«"],
  ["›", ">", "»"],
  ["«", "<", "<"],
  ["»", ">", ">"],
  // The combining gemination mark, and a second strike for the underscore itself.
  ["", "_", "፟"],
  ["፟", "_", "_"],
  // An apostrophe after a wordspace is dropped.
  ["፡", "'", "፡"],
];

const ETHIOPIC_ONES = [..."፩፪፫፬፭፮፯፰፱"];
const ETHIOPIC_TENS = [..."፲፳፴፵፶፷፸፹፺"];
/** `#` then 1 gives ፩, and each 0 after it multiplies by ten, up to ፼፼ (10⁸). */
const POWERS_OF_TEN = ["፩", "፲", "፻", "፲፻", "፼", "፲፼", "፻፼", "፲፻፼", "፼፼"];

function letter(family: string, order: number): string {
  return String.fromCodePoint((family.codePointAt(0) ?? 0) + order);
}

function bothCases(key: string): string[] {
  return [key, key.toUpperCase()];
}

/** Builds the rules. Throws if two rules for the same text and key disagree. */
function buildRules(): KeyRule[] {
  const rules = new Map<string, KeyRule>();
  const add = (before: string, key: string, output: string, stop = false) => {
    const signature = `${before}\u0000${key}`;
    const existing = rules.get(signature);
    if (existing) {
      // Identical rules arise where the reference's rule sets overlap; the first one stands.
      if (existing.output !== output || (existing.stop ?? false) !== stop) {
        throw new Error(`Conflicting Amharic rules for ${JSON.stringify(before)} + ${key}`);
      }
      return;
    }
    rules.set(signature, { ...(before ? { before } : {}), key, output, ...(stop ? { stop } : {}) });
  };

  // Consonant keys type the sixth order; double strikes switch to the homophone.
  for (const [key, family] of Object.entries(CONSONANT_KEYS))
    add("", key, letter(family, ORDER.sixth));
  for (const [family, key, result] of DOUBLE_STRIKES) {
    add(letter(family, ORDER.sixth), key, letter(result, ORDER.sixth));
  }

  // Lone vowels and their chains.
  for (const [key, vowel] of Object.entries(LONE_VOWELS)) {
    for (const typed of bothCases(key)) add("", typed, vowel);
  }
  for (const vowel of LONE_VOWEL_STOPS) add(vowel, "'", vowel, true);
  for (const [before, vowel, output] of VOWEL_CHAINS) {
    for (const typed of bothCases(vowel)) add(before, typed, output);
  }

  // Syllables: sixth + vowel, and third + e for the fifth order.
  for (const family of FAMILIES) {
    for (const [vowel, order] of Object.entries(VOWELS)) {
      for (const typed of bothCases(vowel))
        add(letter(family, ORDER.sixth), typed, letter(family, order));
    }
    for (const typed of bothCases("e")) {
      add(letter(family, ORDER.third), typed, letter(family, ORDER.fifth));
    }
  }

  // Labialized ʷa, then the labiovelar series.
  for (const family of LABIALIZED_A) {
    const output = LABIALIZED_A_EXCEPTIONS[family] ?? letter(family, 7);
    for (const typed of bothCases("a")) add(letter(family, ORDER.second), typed, output);
  }
  for (const [second, [we, wu, wi, wa, wee]] of Object.entries(LABIOVELARS)) {
    for (const [vowel, output] of [
      ["e", we],
      ["u", wu],
      ["i", wi],
      ["a", wa],
    ] as const) {
      for (const typed of bothCases(vowel)) add(second, typed, output);
    }
    for (const typed of bothCases("e")) add(wi, typed, wee);
  }
  // The seventh order and ʷə look alike in ኮ/ኰ and ጎ/ጐ, so a second `o` swaps them.
  for (const [plain, labial] of [
    ["ኮ", "ኰ"],
    ["ጎ", "ጐ"],
  ] as const) {
    add(plain, "o", labial);
    add(labial, "o", plain);
  }

  // An apostrophe after a sixth, second or third order (or ʷi) stops composition, so the next
  // vowel stands alone: gebr'iel → ገብርኤል, not ገብሬል.
  for (const family of FAMILIES)
    add(letter(family, ORDER.sixth), "'", letter(family, ORDER.sixth), true);
  for (const family of LABIALIZED_A) {
    add(letter(family, ORDER.second), "'", letter(family, ORDER.second), true);
  }
  for (const wi of LABIOVELAR_I_STOPS) add(wi, "'", wi, true);
  for (const family of FAMILIES)
    add(letter(family, ORDER.third), "'", letter(family, ORDER.third), true);

  for (const [before, key, output] of PUNCTUATION) add(before, key, output);

  // Numbers. A wordspace or Ethiopic comma typed between digits becomes : or , once a digit
  // from 1 to 9 follows, for times (10:30) and thousands (1,000).
  for (const digit of "0123456789") {
    for (const [mark, ascii] of [
      ["፡", ":"],
      ["፣", ","],
    ] as const) {
      for (const next of "123456789") add(`${digit}${mark}`, next, `${digit}${ascii}${next}`);
    }
  }
  ETHIOPIC_ONES.forEach((numeral, index) => add("#", String(index + 1), numeral));
  POWERS_OF_TEN.slice(0, -1).forEach((power, index) =>
    add(power, "0", POWERS_OF_TEN[index + 1] ?? ""),
  );
  add("፼፼", "0", "፼፼"); // the largest; further zeros are ignored
  for (let index = 1; index < 9; index += 1) {
    const one = ETHIOPIC_ONES[index] ?? "";
    const ten = ETHIOPIC_TENS[index] ?? "";
    add(one, "0", ten);
    add(ten, "0", `${one}፻`);
    add(`${one}፻`, "0", `${ten}፻`);
    add(`${ten}፻`, "0", `${one}፼`);
    add(`${one}፼`, "0", `${ten}፼`);
    add(`${ten}፼`, "0", `${one}፻፼`);
    add(`${one}፻፼`, "0", `${ten}፻፼`);
    add(`${ten}፻፼`, "0", `${one}፼፼`);
  }

  return [...rules.values()];
}

/** One row of the typing chart: the keys for a family and the letter each sequence gives. */
export interface ChartRow {
  /** The consonant key or keys, such as `["l", "L"]` or `["ss"]`. */
  readonly keys: readonly string[];
  /** Orders one to seven, typed with +e, +u, +i, +a, +ie, nothing and +o. */
  readonly orders: readonly string[];
  /** Labialized letters by the vowel keys that follow: `{ ua: "ሏ" }`. */
  readonly labialized: Readonly<Record<string, string>>;
}

/** What each key sequence types, for documentation and on-screen help. */
export interface AmharicMnemonicChart {
  readonly consonants: readonly ChartRow[];
  readonly vowels: readonly (readonly [keys: string, output: string])[];
  readonly punctuation: readonly (readonly [keys: string, output: string])[];
  readonly numerals: readonly (readonly [keys: string, output: string])[];
}

function chart(): AmharicMnemonicChart {
  const keysFor = new Map<string, string[]>();
  for (const [key, family] of Object.entries(CONSONANT_KEYS)) {
    keysFor.set(family, [...(keysFor.get(family) ?? []), key]);
  }
  for (const [family, key, result] of DOUBLE_STRIKES) {
    keysFor.set(
      result,
      (keysFor.get(family) ?? []).filter((k) => k === key).map((k) => k + k),
    );
  }
  const rows: ChartRow[] = [];
  for (const family of FAMILIES) {
    const keys = keysFor.get(family);
    if (!keys) continue; // families without keys (ቐ, ጘ, 𞟠)
    const second = letter(family, ORDER.second);
    const labialized: Record<string, string> = {};
    const series = LABIOVELARS[second];
    if (series) {
      const [we, wu, wi, wa, wee] = series;
      Object.assign(labialized, { ue: we, uu: wu, ui: wi, ua: wa, uie: wee });
    } else if (LABIALIZED_A.includes(family)) {
      labialized.ua = LABIALIZED_A_EXCEPTIONS[family] ?? letter(family, 7);
    }
    rows.push({
      keys,
      orders: Object.values(ORDER).map((order) => letter(family, order)),
      labialized,
    });
  }
  return {
    consonants: rows,
    vowels: [
      ["a", "አ"],
      ["u", "ኡ"],
      ["i", "ኢ"],
      ["aaaa", "ኣ"],
      ["ie", "ኤ"],
      ["e", "እ"],
      ["o", "ኦ"],
      ["aaa", "ዐ"],
      ["uu", "ዑ"],
      ["ii", "ዒ"],
      ["aa", "ዓ"],
      ["iie", "ዔ"],
      ["ee", "ዕ"],
      ["oo", "ዖ"],
      ["ae", "ኧ"],
    ],
    punctuation: [
      [":", "፡"],
      ["::", "።"],
      [",", "፣"],
      [",,", "፥"],
      [";", "፤"],
      [":-", "፦"],
      [":+", "፠"],
      [":#", "፨"],
      ["<", "‹"],
      [">", "›"],
      ["<<", "«"],
      [">>", "»"],
      ["_", "፟"],
    ],
    numerals: [
      ...ETHIOPIC_ONES.map((numeral, index) => [`#${index + 1}`, numeral] as const),
      ...ETHIOPIC_TENS.map((numeral, index) => [`#${index + 1}0`, numeral] as const),
      ["#100", "፻"],
      ["#1000", "፲፻"],
      ["#10000", "፼"],
    ],
  };
}

/** The typing chart of the Amharic mnemonic layout. Frozen. */
export const AMHARIC_MNEMONIC_CHART: AmharicMnemonicChart = deepFreeze(chart());

/** The Amharic mnemonic layout's definition, for {@link createRuleLayout}. */
export const AMHARIC_MNEMONIC: RuleLayoutDefinition = deepFreeze({
  id: "amharic-mnemonic",
  name: "Amharic (mnemonic)",
  languages: ["am"],
  description:
    "Type Amharic as it sounds on a QWERTY keyboard: a consonant key gives the sixth order (s → ስ) and a vowel after it changes the order (sa → ሳ). Follows the Geʾez Frontier Foundation's mnemonic keyboard specification and behaves like its Amharic keyboard (version 3.3).",
  verification: {
    status: "verified",
    references: [
      "standards/keyboard-layouts/amharic-mnemonic.md",
      "https://keyboards.ethiopic.org/specification/",
      "https://github.com/keymanapp/keyboards/tree/master/release/gff/gff_amharic",
      "https://help.keyman.com/keyboard/gff_amharic/current-version",
      "apps/playground/reference/keyman.spec.ts (pnpm verify:keyman)",
    ],
    notes:
      "Built from the reference keyboard's published rules and checked against its documented examples and typing tables. On 2026-12-18 every fixture and 2,500 random key sequences (3,617 in all) were typed into the reference implementation, KeymanWeb 18.0.255 running gff_amharic 3.3, with no difference. Rules the reference applies only in desktop Keyman are not implemented; see the specification.",
  },
  rules: buildRules(),
});

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
