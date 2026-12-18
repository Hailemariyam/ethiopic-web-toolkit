// A minimal evaluator of CLDR rule-based number formatting (RBNF, UTS #35 Part 3 "Numbers",
// §Rule-Based Number Formatting), enough to run CLDR's Ethiopic numbering rules. Tests compare
// formatEthiopicNumber, which follows the CSS Counter Styles algorithm, with this independent
// definition of the same numbers.
//
// The rules below are copied verbatim from CLDR release 48, common/rbnf/root.xml
// (SHA-256 039d7c28df5b34483af387f130afa8f90feffcc6934221ca7b3dd471500712e4), rule sets
// "ethiopic" and "%ethiopic-p*", without the "-x", "x.x" and "0" rules, which the toolkit doesn't
// format. Copyright © 1991-2025 Unicode, Inc. Used under the Unicode License v3
// (https://www.unicode.org/license.txt).

type RuleSet = readonly (readonly [base: bigint, text: string])[];

const RULE_SETS: Readonly<Record<string, RuleSet>> = {
  "%ethiopic": [
    [1n, "፩"],
    [2n, "፪"],
    [3n, "፫"],
    [4n, "፬"],
    [5n, "፭"],
    [6n, "፮"],
    [7n, "፯"],
    [8n, "፰"],
    [9n, "፱"],
    [10n, "፲[→→]"],
    [20n, "፳[→→]"],
    [30n, "፴[→→]"],
    [40n, "፵[→→]"],
    [50n, "፶[→→]"],
    [60n, "፷[→→]"],
    [70n, "፸[→→]"],
    [80n, "፹[→→]"],
    [90n, "፺[→→]"],
    [100n, "፻[→→]"],
    [200n, "←←፻[→→]"],
    [10000n, "፼[→→]"],
    [20000n, "←←፼[→→]"],
    [100000000n, "፼→%%ethiopic-p1→"],
    [200000000n, "←←፼→%%ethiopic-p1→"],
    [1000000000000n, "፼→%%ethiopic-p2→"],
    [2000000000000n, "←←፼→%%ethiopic-p2→"],
    [10000000000000000n, "፼→%%ethiopic-p3→"],
    [20000000000000000n, "←←፼→%%ethiopic-p3→"],
    [1000000000000000000n, "=#,##0="],
  ],
  "%%ethiopic-p": [
    [1n, "=%ethiopic="],
    [10000n, "←←፼[→→]"],
    [100000000n, "←←፼→%%ethiopic-p1→"],
    [1000000000000n, "←←፼→%%ethiopic-p2→"],
    [10000000000000000n, "←←፼→%%ethiopic-p3→"],
  ],
  "%%ethiopic-p1": [
    [0n, "፼"],
    [1n, "፼=%%ethiopic-p="],
    [10000n, "←%ethiopic←፼[→%ethiopic→]"],
  ],
  "%%ethiopic-p2": [
    [0n, "፼፼"],
    [1n, "፼፼=%%ethiopic-p="],
    [100000000n, "←%ethiopic←፼→%%ethiopic-p1→"],
  ],
  "%%ethiopic-p3": [
    [0n, "፼፼፼"],
    [1n, "፼፼፼=%%ethiopic-p="],
    [1000000000000n, "←%ethiopic←፼→%%ethiopic-p2→"],
  ],
};

/** A rule's divisor: the highest power of 10 not above its base value. */
function divisorOf(base: bigint): bigint {
  let divisor = 1n;
  while (divisor * 10n <= base) divisor *= 10n;
  return divisor;
}

/** Substitutions: ←← quotient, →→ remainder, == the number itself; optionally naming a rule set. */
const TOKEN = /\[([^\]]*)\]|←(%{0,2}[\w-]*)←|→(%{0,2}[\w-]*)→|=(%{0,2}[\w-]+|#,##0)=|([^[←→=]+)/gu;

function applyRule(ruleSet: string, base: bigint, text: string, value: bigint): string {
  const divisor = divisorOf(base);
  const quotient = value / divisor;
  const remainder = value % divisor;
  const expand = (part: string): string =>
    [...part.matchAll(TOKEN)]
      .map(([, optional, left, right, same, literal]) => {
        if (optional !== undefined) return remainder === 0n ? "" : expand(optional);
        if (left !== undefined) return formatWithRuleSet(left || ruleSet, quotient);
        if (right !== undefined) return formatWithRuleSet(right || ruleSet, remainder);
        if (same === "#,##0") return value.toLocaleString("en-US");
        if (same !== undefined) return formatWithRuleSet(same, value);
        return literal as string;
      })
      .join("");
  return expand(text);
}

/** Formats `value` with one of the rule sets above. */
export function formatWithRuleSet(ruleSet: string, value: bigint): string {
  const rules = RULE_SETS[ruleSet];
  if (!rules) throw new Error(`Unknown rule set ${ruleSet}`);
  let chosen: readonly [bigint, string] | undefined;
  for (const rule of rules) {
    if (rule[0] <= value) chosen = rule;
  }
  if (!chosen) throw new Error(`No rule in ${ruleSet} for ${value}`);
  return applyRule(ruleSet, chosen[0], chosen[1], value);
}

/** CLDR's spelling of a positive whole number in Ethiopic numerals (below 10¹⁸). */
export function cldrEthiopic(value: bigint): string {
  return formatWithRuleSet("%ethiopic", value);
}
