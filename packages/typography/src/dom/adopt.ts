import { describeValue, EthiopicError, isPlainObject } from "@ethiopic/core";
import type { Typography } from "../configuration/create.js";
import type { StylesheetOptions } from "../css/stylesheet.js";

export interface AdoptStylesheetOptions extends StylesheetOptions {
  /** Where the stylesheet applies: a document or a shadow root. Default: the page's `document`. */
  readonly root?: Document | ShadowRoot;
  /**
   * Nonce for the `<style>` element used where constructed stylesheets aren't supported (Safari
   * before 16.4, Firefox before 101). Constructed stylesheets need none: a Content Security
   * Policy doesn't restrict them.
   */
  readonly nonce?: string;
}

/** A typography stylesheet added to a document or shadow root. */
export interface AdoptedTypography {
  /** Replaces the CSS with that of another typography, or with other stylesheet options. */
  update(typography: Typography, options?: StylesheetOptions): void;
  /** Removes the stylesheet. Calling it again does nothing. */
  remove(): void;
}

interface Adoptable {
  adoptedStyleSheets: CSSStyleSheet[];
}

function splitOptions(options: AdoptStylesheetOptions): {
  root: Document | ShadowRoot | undefined;
  nonce: string | undefined;
  stylesheet: StylesheetOptions;
} {
  if (!isPlainObject(options)) {
    throw new EthiopicError(
      "INVALID_VALUE",
      `Stylesheet options must be an object, got ${describeValue(options)}.`,
    );
  }
  const { root, nonce, ...stylesheet } = options as AdoptStylesheetOptions;
  if (nonce !== undefined && typeof nonce !== "string") {
    throw new EthiopicError(
      "INVALID_VALUE",
      `nonce must be a string, got ${describeValue(nonce)}.`,
    );
  }
  return { root, nonce, stylesheet };
}

function documentOf(root: Document | ShadowRoot): Document {
  return "documentElement" in root ? root : root.ownerDocument;
}

/**
 * Adds a typography's stylesheet to a document (or shadow root) and keeps it updatable: the
 * browser-side counterpart of `typography.toStylesheet()`.
 *
 * It uses a constructed stylesheet (`adoptedStyleSheets`), which works under a strict Content
 * Security Policy without `'unsafe-inline'`. Where constructed stylesheets aren't supported, it
 * falls back to a `<style>` element, which needs `nonce` under such a policy.
 *
 * @throws EthiopicError (`INVALID_VALUE`) without a document (during server rendering, call
 *   `typography.toStylesheet()` instead), or for invalid options.
 *
 * @example
 * const adopted = adoptTypographyStylesheet(createTypography({ preset: "editorial" }));
 * adopted.update(createTypography({ preset: "formal-reports" }));
 * adopted.remove();
 */
export function adoptTypographyStylesheet(
  typography: Typography,
  options: AdoptStylesheetOptions = {},
): AdoptedTypography {
  const { root: givenRoot, nonce, stylesheet } = splitOptions(options);
  const root = givenRoot ?? (globalThis as { document?: Document }).document;
  if (root === undefined) {
    throw new EthiopicError(
      "INVALID_VALUE",
      "adoptTypographyStylesheet needs a document. During server rendering, put typography.toStylesheet() in a <style> element instead.",
    );
  }
  const css = typography.toStylesheet(stylesheet);
  const owner = documentOf(root);
  const view = owner.defaultView as (Window & typeof globalThis) | null;
  const constructable =
    view !== null &&
    "adoptedStyleSheets" in root &&
    typeof view.CSSStyleSheet === "function" &&
    "replaceSync" in view.CSSStyleSheet.prototype;

  let removed = false;
  if (constructable) {
    // The sheet must come from the root's own window, or the browser refuses to adopt it.
    const sheet = new view.CSSStyleSheet();
    sheet.replaceSync(css);
    const adoptable = root as unknown as Adoptable;
    adoptable.adoptedStyleSheets = [...adoptable.adoptedStyleSheets, sheet];
    return Object.freeze({
      update(next: Typography, nextOptions: StylesheetOptions = stylesheet) {
        if (!removed) sheet.replaceSync(next.toStylesheet(nextOptions));
      },
      remove() {
        if (removed) return;
        removed = true;
        adoptable.adoptedStyleSheets = adoptable.adoptedStyleSheets.filter(
          (entry) => entry !== sheet,
        );
      },
    });
  }

  const style = owner.createElement("style");
  // The attribute rather than the nonce property, which Safari has only from 15.4.
  if (nonce !== undefined) style.setAttribute("nonce", nonce);
  style.textContent = css;
  (root === owner ? owner.head : root).append(style);
  return Object.freeze({
    update(next: Typography, nextOptions: StylesheetOptions = stylesheet) {
      if (!removed) style.textContent = next.toStylesheet(nextOptions);
    },
    remove() {
      if (removed) return;
      removed = true;
      style.remove();
    },
  });
}
