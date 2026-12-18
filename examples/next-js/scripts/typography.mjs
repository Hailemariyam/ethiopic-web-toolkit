// Writes the typography stylesheet to a CSS file before `next dev` and `next build`. A CSS file
// is in the server-rendered HTML and the first paint, and needs nothing from a Content Security
// Policy.
import { writeFile } from "node:fs/promises";
import { createTypography } from "@ethiopic/typography";

const typography = createTypography({ preset: "government-documents" });
await writeFile(new URL("../app/typography.css", import.meta.url), typography.toStylesheet());
console.log("Wrote app/typography.css");
