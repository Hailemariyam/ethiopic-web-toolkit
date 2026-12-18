import { formatCodePoint, getEthiopicBlock } from "@ethiopic/core";

/** One character of the typed text, as the Unicode panel shows it. */
export interface CharacterInfo {
  /** What to show: the character, or a name for one that is invisible. */
  readonly label: string;
  /** Such as `U+1230`. */
  readonly codePoint: string;
  /** The Unicode block for Ethiopic characters, else a broad group. */
  readonly block: string;
  /** Whether `label` names the character rather than showing it. */
  readonly named: boolean;
}

const NAMES: Readonly<Record<string, string>> = {
  " ": "space",
  "\n": "line feed",
  "\t": "tab",
  "\u00a0": "no-break space",
};

function blockOf(codePoint: number): string {
  const block = getEthiopicBlock(codePoint);
  if (block) return block.name;
  if (codePoint < 0x80) return "Basic Latin";
  return "Other";
}

export function describeCharacter(character: string): CharacterInfo {
  const codePoint = character.codePointAt(0) ?? 0;
  const name = NAMES[character];
  return {
    label: name ?? character,
    codePoint: formatCodePoint(codePoint),
    block: blockOf(codePoint),
    named: name !== undefined,
  };
}

/**
 * Describes the last `limit` characters of `text` (the end is where typing usually happens),
 * and counts the characters left out.
 */
export function describeText(
  text: string,
  limit = 120,
): { readonly characters: readonly CharacterInfo[]; readonly omitted: number } {
  const characters = [...text];
  const shown = characters.slice(-limit);
  return { characters: shown.map(describeCharacter), omitted: characters.length - shown.length };
}
