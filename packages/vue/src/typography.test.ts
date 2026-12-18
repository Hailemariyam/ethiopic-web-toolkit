import { createTypography } from "@ethiopic/typography";
import { effectScope, nextTick, ref } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import { useTypographyStylesheet } from "./typography.js";

afterEach(() => {
  document.adoptedStyleSheets = [];
});

function css(root: Document | ShadowRoot = document): string {
  return root.adoptedStyleSheets
    .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
    .join("\n");
}

describe("useTypographyStylesheet", () => {
  it("keeps the stylesheet up to date for the scope's lifetime", async () => {
    const preset = ref("editorial");
    const scope = ref<string | undefined>(undefined);
    const effects = effectScope();
    effects.run(() =>
      useTypographyStylesheet(
        () => createTypography({ preset: preset.value }),
        () => (scope.value === undefined ? {} : { scope: scope.value }),
      ),
    );
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(css()).toContain("--ethiopic-line-height: 1.85");
    preset.value = "formal-reports";
    await nextTick();
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(css()).not.toContain("--ethiopic-line-height: 1.85");
    scope.value = ".report";
    await nextTick();
    expect(css()).toContain(".report");
    effects.stop();
    expect(document.adoptedStyleSheets).toHaveLength(0);
  });

  it("adds the stylesheet to a shadow root", () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const effects = effectScope();
    effects.run(() => useTypographyStylesheet(createTypography(), { root }));
    expect(root.adoptedStyleSheets).toHaveLength(1);
    expect(document.adoptedStyleSheets).toHaveLength(0);
    effects.stop();
    expect(root.adoptedStyleSheets).toHaveLength(0);
  });
});
