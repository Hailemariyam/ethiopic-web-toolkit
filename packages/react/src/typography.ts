import type { Typography } from "@ethiopic/typography";
import type { AdoptStylesheetOptions } from "@ethiopic/typography/dom";
import { adoptTypographyStylesheet } from "@ethiopic/typography/dom";
import { useEffect } from "react";

/**
 * Adds a typography's stylesheet to the document (or to `options.root`, a shadow root) while the
 * component is mounted, and replaces it when the typography or the options change. Create the
 * typography outside the component or with `useMemo`: a new object each render rebuilds the
 * stylesheet each render.
 *
 * It uses a constructed stylesheet, which a strict Content Security Policy allows. During server
 * rendering nothing happens: put `typography.toStylesheet()` in a `<style>` element there.
 *
 * @example
 * const typography = createTypography({ preset: "government-documents" });
 * function App() {
 *   useTypographyStylesheet(typography);
 *   return <main lang="am">…</main>;
 * }
 */
export function useTypographyStylesheet(
  typography: Typography,
  options: AdoptStylesheetOptions = {},
): void {
  const { root, nonce, prefix, scope, layer, elements } = options;
  useEffect(() => {
    const adopted = adoptTypographyStylesheet(typography, options);
    return () => adopted.remove();
    // The options object may be new each render: its values are the dependencies.
  }, [typography, root, nonce, prefix, scope, layer, elements]);
}
