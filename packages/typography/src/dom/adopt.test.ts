import { EthiopicError } from "@ethiopic/core";
import { describe, expect, it, vi } from "vitest";
import { createTypography } from "../configuration/create.js";
import { adoptTypographyStylesheet } from "./adopt.js";

class FakeSheet {
  css = "";
  replaceSync(css: string): void {
    this.css = css;
  }
}

class FakeStyle {
  nonce = "";
  textContent = "";
  setAttribute(name: string, value: string): void {
    if (name === "nonce") this.nonce = value;
  }
  parent: FakeContainer | undefined;
  remove(): void {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = undefined;
  }
}

class FakeContainer {
  children: FakeStyle[] = [];
  append(style: FakeStyle): void {
    style.parent = this;
    this.children.push(style);
  }
}

function fakeDocument({ constructable = true } = {}) {
  const view = constructable ? { CSSStyleSheet: FakeSheet } : { CSSStyleSheet: undefined };
  const document = {
    documentElement: {},
    defaultView: view,
    head: new FakeContainer(),
    createElement: () => new FakeStyle(),
    ...(constructable ? { adoptedStyleSheets: [] as FakeSheet[] } : {}),
  };
  return document;
}

const asDocument = (value: unknown) => value as Document;
const editorial = createTypography({ preset: "editorial" });
const formal = createTypography({ preset: "formal-reports" });

describe("adoptTypographyStylesheet", () => {
  it("adopts a constructed stylesheet, updates it and removes it", () => {
    const document = fakeDocument();
    const other = new FakeSheet();
    document.adoptedStyleSheets!.push(other);
    const adopted = adoptTypographyStylesheet(editorial, {
      root: asDocument(document),
      scope: "#x",
    });
    expect(document.adoptedStyleSheets).toHaveLength(2);
    const sheet = document.adoptedStyleSheets![1] as FakeSheet;
    expect(sheet.css).toBe(editorial.toStylesheet({ scope: "#x" }));

    adopted.update(formal);
    expect(sheet.css).toBe(formal.toStylesheet({ scope: "#x" }));
    adopted.update(formal, { layer: "typography" });
    expect(sheet.css).toBe(formal.toStylesheet({ layer: "typography" }));

    adopted.remove();
    expect(document.adoptedStyleSheets).toEqual([other]);
    adopted.remove();
    adopted.update(editorial);
    expect(sheet.css).toBe(formal.toStylesheet({ layer: "typography" }));
    expect(Object.isFrozen(adopted)).toBe(true);
  });

  it("adopts into a shadow root, with a sheet from the root's window", () => {
    const document = fakeDocument();
    const shadow = { ownerDocument: document, adoptedStyleSheets: [] as FakeSheet[] };
    adoptTypographyStylesheet(editorial, { root: shadow as unknown as ShadowRoot });
    expect(shadow.adoptedStyleSheets[0]).toBeInstanceOf(FakeSheet);
    expect(document.adoptedStyleSheets).toEqual([]);
  });

  it("falls back to a <style> element, with a nonce, where sheets can't be constructed", () => {
    const document = fakeDocument({ constructable: false });
    const adopted = adoptTypographyStylesheet(editorial, {
      root: asDocument(document),
      nonce: "abc",
    });
    const [style] = document.head.children;
    expect(style?.nonce).toBe("abc");
    expect(style?.textContent).toBe(editorial.toStylesheet());
    adopted.update(formal);
    expect(style?.textContent).toBe(formal.toStylesheet());
    adopted.remove();
    expect(document.head.children).toEqual([]);
    adopted.remove();
    adopted.update(editorial);
    expect(style?.textContent).toBe(formal.toStylesheet());
  });

  it("appends the fallback <style> to a shadow root itself", () => {
    const document = fakeDocument({ constructable: false });
    const shadow = Object.assign(new FakeContainer(), { ownerDocument: document });
    adoptTypographyStylesheet(editorial, { root: shadow as unknown as ShadowRoot });
    expect(shadow.children).toHaveLength(1);
    expect(shadow.children[0]?.nonce).toBe("");
    expect(document.head.children).toEqual([]);
  });

  it("uses the global document by default", () => {
    const document = fakeDocument();
    vi.stubGlobal("document", document);
    adoptTypographyStylesheet(editorial);
    expect(document.adoptedStyleSheets).toHaveLength(1);
  });

  it("explains what to do without a document", () => {
    expect(() => adoptTypographyStylesheet(editorial)).toThrow(/typography.toStylesheet\(\)/);
  });

  it("rejects invalid options", () => {
    const root = asDocument(fakeDocument());
    expect(() =>
      adoptTypographyStylesheet(editorial, { root, nonce: 1 as unknown as string }),
    ).toThrow(EthiopicError);
    expect(() => adoptTypographyStylesheet(editorial, null as unknown as object)).toThrow(
      /must be an object, got null/,
    );
    expect(() => adoptTypographyStylesheet(editorial, { root, scope: "a { }" })).toThrow();
    expect(() => adoptTypographyStylesheet(editorial, { root, layer: "not a layer!" })).toThrow(
      EthiopicError,
    );
  });
});
