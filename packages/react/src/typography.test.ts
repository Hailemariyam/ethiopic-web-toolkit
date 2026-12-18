import { createTypography } from "@ethiopic/typography";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTypographyStylesheet } from "./typography.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const editorial = createTypography({ preset: "editorial" });
const formal = createTypography({ preset: "formal-reports" });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  document.adoptedStyleSheets = [];
});

function Styled(props: { typography: typeof editorial; scope?: string }) {
  useTypographyStylesheet(
    props.typography,
    props.scope === undefined ? {} : { scope: props.scope },
  );
  return null;
}

function css(): string {
  return document.adoptedStyleSheets
    .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
    .join("\n");
}

describe("useTypographyStylesheet", () => {
  it("adds the stylesheet while mounted", () => {
    act(() => root.render(createElement(Styled, { typography: editorial })));
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(css()).toContain("--ethiopic-line-height: 1.85");
    act(() => root.unmount());
    expect(document.adoptedStyleSheets).toHaveLength(0);
    root = createRoot(container);
  });

  it("replaces it when the typography or the options change, and not otherwise", () => {
    act(() => root.render(createElement(Styled, { typography: editorial })));
    const [first] = document.adoptedStyleSheets;
    act(() => root.render(createElement(Styled, { typography: editorial })));
    expect(document.adoptedStyleSheets).toEqual([first]);
    act(() => root.render(createElement(Styled, { typography: formal })));
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(document.adoptedStyleSheets[0]).not.toBe(first);
    act(() => root.render(createElement(Styled, { typography: formal, scope: ".report" })));
    expect(css()).toContain(".report");
  });
});
