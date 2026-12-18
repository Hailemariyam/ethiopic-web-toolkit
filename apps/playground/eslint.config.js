import { base } from "@ethiopic/eslint-config";
import { defineConfig } from "eslint/config";

const htmlSink = "Build elements with the h() helper: HTML strings are unsafe (SRS §15.4).";

export default defineConfig([
  base,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: htmlSink },
        { property: "outerHTML", message: htmlSink },
        { property: "insertAdjacentHTML", message: htmlSink },
        { object: "document", property: "write", message: htmlSink },
        { object: "document", property: "writeln", message: htmlSink },
      ],
    },
  },
]);
