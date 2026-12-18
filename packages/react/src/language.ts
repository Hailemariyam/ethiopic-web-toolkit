import type { ConfigStore, CoreConfig, LanguageDefinition, Registry } from "@ethiopic/core";
import { getGlobalConfig, getLanguageRegistry } from "@ethiopic/core";
import { useCallback, useSyncExternalStore } from "react";

export interface UseEthiopicLanguageOptions {
  /** The configuration that holds the language. Default: the global one (`configure`). */
  readonly config?: ConfigStore<CoreConfig>;
  /** Where the language is looked up. Default: the shared registry with the built-in languages. */
  readonly registry?: Registry<LanguageDefinition>;
}

/** The application's language of Ethiopic-script text, as React state. */
export interface EthiopicLanguage {
  /** The configured language: an id or tag such as `am`. */
  readonly language: string;
  /** Its definition, or `undefined` for a language the registry doesn't know. */
  readonly definition: LanguageDefinition | undefined;
  /** The BCP 47 tag for `lang` attributes on Ethiopic-script text, such as `om-Ethi`. */
  readonly tag: string;
  /**
   * Changes the configured language, for every component that uses it.
   *
   * @throws ValidationError for a value that isn't a BCP 47 language tag; nothing changes.
   */
  setLanguage(language: string): void;
}

/** Finds a language by id, then by tag. */
function findLanguage(
  registry: Registry<LanguageDefinition>,
  language: string,
): LanguageDefinition | undefined {
  return registry.get(language) ?? registry.list().find((entry) => entry.tag === language);
}

/**
 * The `language` setting of the configuration, kept in sync across components (SRS §6.4,
 * language state). During server rendering it returns the configured value.
 *
 * @example
 * function Article({ children }) {
 *   const { tag } = useEthiopicLanguage();
 *   return <article lang={tag}>{children}</article>;
 * }
 */
export function useEthiopicLanguage(options: UseEthiopicLanguageOptions = {}): EthiopicLanguage {
  const config = options.config ?? getGlobalConfig();
  const registry = options.registry ?? getLanguageRegistry();
  const subscribe = useCallback((listener: () => void) => config.subscribe(listener), [config]);
  const read = (): string => config.get().language;
  const language = useSyncExternalStore(subscribe, read, read);
  const setLanguage = useCallback(
    (next: string) => {
      config.set({ language: next });
    },
    [config],
  );
  const definition = findLanguage(registry, language);
  return { language, definition, tag: definition?.tag ?? language, setLanguage };
}
