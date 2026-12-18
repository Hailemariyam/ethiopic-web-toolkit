import type { Typography } from "@ethiopic/typography";
import type { AdoptStylesheetOptions } from "@ethiopic/typography/dom";
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";
import type { MaybeRefOrGetter } from "vue";
import { toValue, watch } from "vue";

/**
 * Adds a typography's stylesheet to the document (or to `options.root`, a shadow root) for as
 * long as the component or effect scope lives, and replaces it when the typography or options,
 * given as refs or getters, change.
 *
 * It uses a constructed stylesheet, which a strict Content Security Policy allows. During server
 * rendering nothing happens: put `typography.toStylesheet()` in a `<style>` element there.
 *
 * @example
 * const preset = ref("general-web");
 * useTypographyStylesheet(() => createTypography({ preset: preset.value }));
 */
export function useTypographyStylesheet(
  typography: MaybeRefOrGetter<Typography>,
  options: MaybeRefOrGetter<AdoptStylesheetOptions> = {},
): void {
  if (typeof document === "undefined" && toValue(options).root === undefined) return;
  watch(
    [() => toValue(typography), () => toValue(options)],
    ([current, currentOptions], _previous, onCleanup) => {
      const adopted = adoptTypographyStylesheet(current, currentOptions);
      onCleanup(() => adopted.remove());
    },
    { immediate: true },
  );
}
