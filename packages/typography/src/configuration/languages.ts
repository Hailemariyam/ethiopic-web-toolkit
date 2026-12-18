import { EthiopicError, getLanguageRegistry, isLanguageTag } from "@ethiopic/core";

import type { Script } from "../types.js";

/**
 * "Undetermined language, Ethiopic script": the tag for Ethiopic text whose language isn't known,
 * such as a list of characters.
 */
export const UNDETERMINED_ETHIOPIC = "und-Ethi";

/**
 * The default Ethiopic-script languages: the `tag` of every language in the core language
 * registry (built-ins and any registered by the application), then `und-Ethi`.
 */
export function defaultEthiopicLanguages(): readonly string[] {
  const tags = getLanguageRegistry()
    .list()
    .map((language) => language.tag);
  return Object.freeze([...new Set([...tags, UNDETERMINED_ETHIOPIC])]);
}

/** Throws unless `tag` is a well-formed BCP 47 language tag. */
export function checkTag(tag: string): string {
  if (!isLanguageTag(tag)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `${JSON.stringify(String(tag).slice(0, 40))} is not a well-formed BCP 47 language tag.`,
    );
  }
  return tag;
}

/**
 * Validated tags, as written, without repeats (ignoring case). They aren't canonicalized:
 * canonical forms replace aliases (`amh` becomes `am`), and `:lang(am)` doesn't match
 * `lang="amh"`, so a tag must stay the one the content uses.
 */
export function uniqueTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  return tags.map(checkTag).filter((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** True when a tag has a script subtag: `om-Ethi`, `am-Latn-ET`. */
export function hasScriptSubtag(tag: string): boolean {
  return /^[a-z]{2,8}-[a-z]{4}(?:-|$)/i.test(tag);
}

/**
 * The Latin-script variant of each language that doesn't name its script: `am` → `am-Latn`.
 * `:lang(am)` also matches `am-Latn` (romanized Amharic), so these are excluded from the
 * Ethiopic settings.
 */
export function latinVariants(languages: readonly string[]): string[] {
  return languages.filter((tag) => !hasScriptSubtag(tag)).map((tag) => `${tag}-Latn`);
}

// CSS :lang() prefix matching (Selectors 3, which every browser supports): a tag matches a range
// when it equals the range or starts with the range and a hyphen, ignoring case.
function matchesRange(tag: string, range: string): boolean {
  const a = tag.toLowerCase();
  const b = range.toLowerCase();
  return a === b || a.startsWith(`${b}-`);
}

/**
 * Which settings text in a language gets, decided the way the generated stylesheet decides it:
 * Ethiopic when the tag matches one of `languages` as `:lang()` does and isn't its `-Latn`
 * variant, Latin otherwise. A script subtag alone doesn't make a language Ethiopic (`sgw-Ethi`
 * needs `sgw` or `sgw-Ethi` in the list), because CSS can't match on the script subtag in Chrome.
 */
export function scriptForLanguage(tag: string, languages: readonly string[]): Script {
  checkTag(tag);
  // Compared as written, ignoring case, like :lang(): browsers don't map aliases ("amh" isn't "am").
  const ethiopic = languages.some((range) => matchesRange(tag, range));
  if (!ethiopic) return "latin";
  return latinVariants(languages).some((range) => matchesRange(tag, range)) ? "latin" : "ethiopic";
}
