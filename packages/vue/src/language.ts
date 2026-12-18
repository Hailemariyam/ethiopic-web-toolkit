import type { ConfigStore, CoreConfig, LanguageDefinition, Registry } from "@ethiopic/core";
import { getGlobalConfig, getLanguageRegistry } from "@ethiopic/core";
import type { ComputedRef, WritableComputedRef } from "vue";
import { computed, getCurrentScope, onScopeDispose, shallowRef } from "vue";

export interface UseEthiopicLanguageOptions {
  /** The configuration that holds the language. Default: the global one (`configure`). */
  readonly config?: ConfigStore<CoreConfig>;
  /** Where the language is looked up. Default: the shared registry with the built-in languages. */
  readonly registry?: Registry<LanguageDefinition>;
}

/** The application's language of Ethiopic-script text, as refs. */
export interface EthiopicLanguage {
  /**
   * The configured language, an id or tag such as `am`. Writable: setting it changes the
   * configuration, so `v-model` on a `<select>` works.
   */
  readonly language: WritableComputedRef<string>;
  /** Its definition, or `undefined` for a language the registry doesn't know. */
  readonly definition: ComputedRef<LanguageDefinition | undefined>;
  /** The BCP 47 tag for `lang` attributes on Ethiopic-script text, such as `om-Ethi`. */
  readonly tag: ComputedRef<string>;
  /**
   * Changes the configured language.
   *
   * @throws ValidationError for a value that isn't a BCP 47 language tag; nothing changes.
   */
  setLanguage(language: string): void;
}

/**
 * The `language` setting of the configuration as refs, in sync with every other user of the
 * configuration (SRS §6.5). The subscription ends with the component or effect scope.
 *
 * @example
 * <script setup>
 * const { tag } = useEthiopicLanguage();
 * </script>
 * <template><article :lang="tag">…</article></template>
 */
export function useEthiopicLanguage(options: UseEthiopicLanguageOptions = {}): EthiopicLanguage {
  const config = options.config ?? getGlobalConfig();
  const registry = options.registry ?? getLanguageRegistry();
  const current = shallowRef(config.get().language);
  const unsubscribe = config.subscribe((value) => {
    current.value = value.language;
  });
  if (getCurrentScope()) onScopeDispose(unsubscribe);

  const setLanguage = (next: string): void => {
    config.set({ language: next });
  };
  const language = computed({ get: () => current.value, set: setLanguage });
  const definition = computed(
    () =>
      registry.get(current.value) ?? registry.list().find((entry) => entry.tag === current.value),
  );
  const tag = computed(() => definition.value?.tag ?? current.value);
  return { language, definition, tag, setLanguage };
}
