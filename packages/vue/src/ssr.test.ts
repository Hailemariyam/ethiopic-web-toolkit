// @vitest-environment node
import { createTypography } from "@ethiopic/typography";
import { createSSRApp, defineComponent, h, withDirectives } from "vue";
import { renderToString } from "vue/server-renderer";
import { describe, expect, it } from "vitest";
import {
  EthiopicPlugin,
  useEthiopicKeyboard,
  useEthiopicLanguage,
  useTypographyStylesheet,
  vEthiopicKeyboard,
} from "./index.js";

const typography = createTypography();

describe("server rendering", () => {
  it("renders without a DOM, attaching nothing", async () => {
    expect(typeof document).toBe("undefined");
    const Page = defineComponent({
      setup() {
        const keyboard = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
        const { tag } = useEthiopicLanguage();
        useTypographyStylesheet(typography);
        return () =>
          h("main", { lang: tag.value }, [
            h("textarea", { ref: keyboard.target }),
            withDirectives(h("input", { type: "text" }), [[vEthiopicKeyboard, "amharic-mnemonic"]]),
            h("p", `${keyboard.layout.value.name}: ${String(keyboard.enabled.value)}`),
          ]);
      },
    });
    const html = await renderToString(createSSRApp(Page).use(EthiopicPlugin));
    expect(html).toBe(
      '<main lang="am"><textarea></textarea><input type="text"><p>Amharic (mnemonic): true</p></main>',
    );
  });
});
