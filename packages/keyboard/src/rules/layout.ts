import type {
  KeyboardContext,
  KeyboardInput,
  KeyboardResult,
  KeyboardState,
  LayoutVerification,
} from "@ethiopic/core";
import {
  INITIAL_KEYBOARD_STATE,
  KEYBOARD_CONTEXT_LENGTH,
  toCodePoints,
  ValidationError,
} from "@ethiopic/core";
import type { KeyRule, RuleLayout, RuleLayoutDefinition } from "./types.js";
import { validateRuleLayout } from "./validate.js";

/**
 * The state a rule layout keeps: where compositions were stopped, each as the number of code
 * points between the stop and the caret. A rule doesn't match across a stop.
 */
interface RuleLayoutState extends KeyboardState {
  readonly stops: readonly number[];
}

interface CompiledRule {
  readonly before: string;
  readonly beforeLength: number;
  readonly output: readonly number[];
  readonly stop: boolean;
}

function stopsOf(state: KeyboardState): readonly number[] {
  const stops = (state as Partial<RuleLayoutState>).stops;
  return Array.isArray(stops) ? stops : [];
}

function withStops(stops: readonly number[]): KeyboardState {
  // Stops beyond the context can never block a rule again.
  const kept = stops.filter((offset) => offset < KEYBOARD_CONTEXT_LENGTH);
  return kept.length === 0
    ? INITIAL_KEYBOARD_STATE
    : Object.freeze({ stops: Object.freeze(kept) } satisfies RuleLayoutState);
}

function hasModifier(input: KeyboardInput): boolean {
  const { ctrl, alt, meta } = input.modifiers;
  return ctrl || alt || meta;
}

/**
 * Creates a keyboard layout from rules. The definition is validated first, and the layout is
 * frozen. Rules are data, so this is the safe way to accept layouts from users or files.
 *
 * @throws ValidationError (`INVALID_VALUE`) listing every problem with the definition.
 *
 * @example
 * const layout = createRuleLayout({
 *   id: "tiny", name: "Tiny", languages: ["am"],
 *   rules: [{ key: "s", output: "ስ" }, { before: "ስ", key: "a", output: "ሳ" }],
 * });
 */
export function createRuleLayout(definition: RuleLayoutDefinition): RuleLayout {
  const issues = validateRuleLayout(definition);
  if (issues.length > 0) {
    throw new ValidationError(`Keyboard layout "${String(definition.id)}"`, issues);
  }

  const rules = Object.freeze(
    definition.rules.map((rule: KeyRule) =>
      Object.freeze({
        before: rule.before ?? "",
        key: rule.key,
        output: rule.output,
        stop: rule.stop ?? false,
      }),
    ),
  );

  // Rules by key, longest `before` first. Sorting is stable, so rules of equal length keep their
  // order, although validation already guarantees that at most one of them can match.
  const byKey = new Map<string, CompiledRule[]>();
  for (const rule of rules) {
    const list = byKey.get(rule.key) ?? [];
    list.push({
      before: rule.before,
      beforeLength: toCodePoints(rule.before).length,
      output: toCodePoints(rule.output),
      stop: rule.stop,
    });
    byKey.set(rule.key, list);
  }
  for (const list of byKey.values()) list.sort((a, b) => b.beforeLength - a.beforeLength);

  function process(input: KeyboardInput, context: KeyboardContext): KeyboardResult {
    if (hasModifier(input) || toCodePoints(input.key).length !== 1) {
      // Shortcuts and named keys (Enter, Tab) aren't typing; they end any composition.
      return { handled: false, state: INITIAL_KEYBOARD_STATE };
    }
    const stops = stopsOf(context.state);
    const rule = byKey
      .get(input.key)
      ?.find(
        (candidate) =>
          !stops.some((offset) => offset < candidate.beforeLength) &&
          context.before.endsWith(candidate.before),
      );
    if (!rule) {
      // The key's character is inserted as it is, one code point further from every stop.
      return { handled: false, state: withStops(stops.map((offset) => offset + 1)) };
    }

    // Only replace what changes: ል + ' → ል (with a stop) deletes and inserts nothing.
    const before = toCodePoints(rule.before);
    let common = 0;
    while (
      common < before.length &&
      common < rule.output.length &&
      before[common] === rule.output[common]
    ) {
      common += 1;
    }
    const shift = rule.output.length - rule.beforeLength;
    const kept = stops.filter((offset) => offset >= rule.beforeLength).map((o) => o + shift);
    return {
      handled: true,
      deleteBefore: rule.beforeLength - common,
      insert: String.fromCodePoint(...rule.output.slice(common)),
      state: withStops(rule.stop ? [0, ...kept] : kept),
    };
  }

  const layout: RuleLayout = {
    id: definition.id,
    name: definition.name,
    languages: Object.freeze([...definition.languages]),
    ...(definition.description === undefined ? {} : { description: definition.description }),
    ...(definition.verification === undefined
      ? {}
      : { verification: freezeVerification(definition.verification) }),
    rules,
    process,
  };
  return Object.freeze(layout);
}

function freezeVerification(verification: LayoutVerification): LayoutVerification {
  return Object.freeze({
    ...verification,
    ...(verification.references === undefined
      ? {}
      : { references: Object.freeze([...verification.references]) }),
  });
}
