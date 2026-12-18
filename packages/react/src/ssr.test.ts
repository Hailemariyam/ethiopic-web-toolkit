// @vitest-environment node
import { createTypography } from "@ethiopic/typography";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useEthiopicKeyboard, useEthiopicLanguage, useTypographyStylesheet } from "./index.js";

const typography = createTypography();

function Page() {
  const keyboard = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
  const { tag } = useEthiopicLanguage();
  useTypographyStylesheet(typography);
  return createElement("main", { lang: tag }, [
    createElement("style", { key: "style" }, typography.toStylesheet()),
    createElement("textarea", { key: "field", ref: keyboard.ref, defaultValue: "" }),
    createElement("p", { key: "status" }, `${keyboard.layout.name}: ${String(keyboard.enabled)}`),
  ]);
}

describe("server rendering", () => {
  it("renders without a DOM, attaching nothing", () => {
    expect(typeof document).toBe("undefined");
    const html = renderToString(createElement(Page));
    expect(html).toMatch(/^<main lang="am"><style>/);
    expect(html).toContain("<textarea></textarea><p>Amharic (mnemonic): true</p></main>");
  });
});
