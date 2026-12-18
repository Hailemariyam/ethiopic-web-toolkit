import type { KeyboardLayout, LayoutVerification } from "@ethiopic/core";

/**
 * One rule of a rule-based layout: when `key` is typed right after the text `before`, that text
 * is replaced with `output`. Ethiopic input methods compose this way. After ስ, the key `a`
 * replaces it with ሳ: `{ before: "ስ", key: "a", output: "ሳ" }`.
 */
export interface KeyRule {
  /**
   * Text that must come immediately before the caret, at most 16 code points. Default `""`: the
   * rule applies anywhere.
   */
  readonly before?: string;
  /** The character the key types (`KeyboardEvent.key`): one code point, such as `"a"` or `":"`. */
  readonly key: string;
  /** Replaces `before`, at most 16 code points. May be empty: the key is then swallowed. */
  readonly output: string;
  /**
   * Stop composing after the output, so that no later rule combines with the text up to here.
   * This is how an apostrophe keeps ል and አ apart in `mel'ak` → መልአክ. The stop is invisible
   * and lasts until the caret moves.
   */
  readonly stop?: boolean;
}

/** Everything needed to build a rule-based layout with {@link createRuleLayout}. */
export interface RuleLayoutDefinition {
  /** Kebab-case id, unique in a registry. */
  readonly id: string;
  readonly name: string;
  /** Canonical BCP 47 tags of the languages the layout is meant for. */
  readonly languages: readonly string[];
  readonly description?: string;
  readonly verification?: LayoutVerification;
  /**
   * The rules. When several match, the one with the longest `before` wins. Two rules with the
   * same `before` and `key` are an error.
   */
  readonly rules: readonly KeyRule[];
}

/** A layout made from rules. It also exposes its rules, frozen, in the order given. */
export interface RuleLayout extends KeyboardLayout {
  readonly rules: readonly Readonly<Required<KeyRule>>[];
}
