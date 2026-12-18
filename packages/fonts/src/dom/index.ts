import type { Listener, Unsubscribe } from "@ethiopic/core";
import { createEmitter, EthiopicError } from "@ethiopic/core";
import type { FontFaceRule } from "../css.js";
import { formatFontFaceSources, formatWeight } from "../css.js";

/**
 * Browser font loading through the CSS Font Loading API (`FontFace`, `document.fonts`).
 *
 * Most pages don't need it: `@font-face` rules with an Ethiopic `unicode-range` (see
 * `createFontFaces`) already load fonts lazily, only when Ethiopic text appears. Load
 * explicitly when you must know a font is ready, for example before measuring text, drawing
 * on a canvas, or showing a font preview without a flash of fallback text.
 */

export interface LoaderEnvironment {
  /** The document whose font set receives the faces. Default: the global `document`. */
  readonly document?: Document;
}

function resolveDocument(environment: LoaderEnvironment): Document {
  const doc = environment.document ?? (globalThis as { document?: Document }).document;
  if (!doc?.fonts || typeof FontFace === "undefined") {
    throw new EthiopicError(
      "INVALID_VALUE",
      "Font loading needs a browser with the CSS Font Loading API; call it on the client, not during server rendering.",
    );
  }
  return doc;
}

/** Creates a `FontFace` for a rule, with the same escaping as the generated CSS. */
export function createFontFace(rule: FontFaceRule): FontFace {
  const descriptors: FontFaceDescriptors = {
    style: rule.style ?? "normal",
    display: rule.display ?? "swap",
  };
  const weight = formatWeight(rule.weight);
  if (weight) descriptors.weight = weight;
  if (rule.stretch) descriptors.stretch = `${rule.stretch[0]}% ${rule.stretch[1]}%`;
  if (rule.unicodeRange) descriptors.unicodeRange = rule.unicodeRange;
  return new FontFace(rule.family, formatFontFaceSources(rule.sources), descriptors);
}

/**
 * Adds a face to the document and loads it. Resolves once the font file is downloaded and
 * parsed; rejects if no source could be loaded.
 */
export async function loadFontFace(
  rule: FontFaceRule,
  environment: LoaderEnvironment = {},
): Promise<FontFace> {
  const doc = resolveDocument(environment);
  const face = createFontFace(rule);
  doc.fonts.add(face);
  try {
    return await face.load();
  } catch (error) {
    doc.fonts.delete(face);
    throw new EthiopicError("INVALID_VALUE", `Couldn't load the font "${rule.family}".`, {
      cause: error,
    });
  }
}

export interface FontLoaderEvents {
  readonly load: { readonly rule: FontFaceRule; readonly face: FontFace };
  readonly error: { readonly rule: FontFaceRule; readonly error: unknown };
}

/** Loads font faces once each, however often they are requested. */
export interface FontLoader {
  /** Loads a face, or returns the pending or finished load of an identical rule. */
  load(rule: FontFaceRule): Promise<FontFace>;
  /** Loads several faces in parallel. */
  loadAll(rules: readonly FontFaceRule[]): Promise<FontFace[]>;
  /** Whether an identical rule has finished loading. */
  isLoaded(rule: FontFaceRule): boolean;
  on<Type extends keyof FontLoaderEvents & string>(
    type: Type,
    listener: Listener<FontLoaderEvents[Type]>,
  ): Unsubscribe;
  /** Removes every face this loader added from the document. */
  dispose(): void;
}

function ruleKey(rule: FontFaceRule): string {
  return JSON.stringify([
    rule.family,
    rule.sources,
    rule.style ?? "normal",
    rule.weight ?? null,
    rule.stretch ?? null,
    rule.unicodeRange ?? null,
  ]);
}

/**
 * Creates a loader that deduplicates requests: previews and components can ask for the same
 * font freely. A failed load is forgotten, so asking again retries.
 */
export function createFontLoader(environment: LoaderEnvironment = {}): FontLoader {
  const pending = new Map<string, Promise<FontFace>>();
  const loaded = new Map<string, FontFace>();
  const emitter = createEmitter<FontLoaderEvents>();

  function load(rule: FontFaceRule): Promise<FontFace> {
    const key = ruleKey(rule);
    const existing = pending.get(key);
    if (existing) return existing;
    const promise = loadFontFace(rule, environment).then(
      (face) => {
        loaded.set(key, face);
        emitter.emit("load", { rule, face });
        return face;
      },
      (error: unknown) => {
        pending.delete(key);
        emitter.emit("error", { rule, error });
        throw error;
      },
    );
    pending.set(key, promise);
    return promise;
  }

  return {
    load,
    loadAll: (rules) => Promise.all(rules.map(load)),
    isLoaded: (rule) => loaded.has(ruleKey(rule)),
    on: (type, listener) => emitter.on(type, listener),
    dispose() {
      const doc = environment.document ?? (globalThis as { document?: Document }).document;
      for (const face of loaded.values()) doc?.fonts.delete(face);
      loaded.clear();
      pending.clear();
      emitter.clear();
    },
  };
}

/** Resolves when the document's fonts have finished loading (`document.fonts.ready`). */
export async function whenFontsReady(environment: LoaderEnvironment = {}): Promise<void> {
  await resolveDocument(environment).fonts.ready;
}
