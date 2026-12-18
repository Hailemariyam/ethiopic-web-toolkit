import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { captureClipboard } from "./clipboard.js";

// The typography page styles its preview with the stylesheet @ethiopic/typography generates.
// These tests check that stylesheet in a real browser, with real Amharic and English text
// (SRS Phase 3: "actual rendering must be tested with real Ethiopic text").

const PRESETS = [
  "general-web",
  "government-documents",
  "administrative-dashboard",
  "educational",
  "editorial",
  "formal-reports",
];

function watchPage(page: Page, baseURL: string) {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) {
      problems.push(`third-party request: ${request.url()}`);
    }
  });
  return problems;
}

async function open(page: Page, path = "/typography.html") {
  await page.goto(path);
  await expect(page.locator("#load-status")).toHaveText(/ loaded\.$/);
}

function codeBlock(page: Page, title: string): Locator {
  return page
    .locator(".code-block")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}

function group(page: Page, legend: string): Locator {
  return page.getByRole("group", { name: legend, exact: true });
}

async function chooseFont(page: Page, script: "Ethiopic" | "Latin", family: string) {
  await group(page, `${script} text`).getByLabel("Font").selectOption({ label: family });
  await expect(page.locator("#load-status")).toHaveText(new RegExp(`${family}.* loaded\\.$`));
}

const preview = (page: Page) => page.locator("#typography-preview");

/** Computed styles of an element, with line height as a multiple of the font size. */
async function styles(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      // Chrome quotes family names with spaces ("Noto Sans Ethiopic"), Firefox doesn't.
      fontFamily: style.fontFamily.replaceAll('"', ""),
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      lineHeight:
        Math.round((parseFloat(style.lineHeight) / parseFloat(style.fontSize)) * 100) / 100,
      lineHeightPx: style.lineHeight,
      direction: style.direction,
      unicodeBidi: style.unicodeBidi,
      textDecorationLine: style.textDecorationLine,
    };
  });
}

/** The fonts Chrome drew an element's own text with, by the names inside the font files. */
async function renderedFonts(page: Page, selector: string): Promise<string[]> {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
  await client.detach();
  return fonts.map((font) => `${font.familyName}${font.isCustomFont ? "" : " (system)"}`).sort();
}

test("applies the generated stylesheet under the CSP, without errors", async ({
  page,
  baseURL,
}) => {
  const problems = watchPage(page, baseURL ?? "");
  await open(page);
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(csp).toContain("style-src 'self'");
  expect(csp).toContain("require-trusted-types-for 'script'");
  const rules = await page.evaluate(() =>
    document.adoptedStyleSheets.reduce((count, sheet) => count + sheet.cssRules.length, 0),
  );
  expect(rules).toBeGreaterThan(10);
  for (const preset of PRESETS.slice(1)) {
    await page.getByLabel("Start from").selectOption(preset);
    await expect(page.locator("#load-status")).toHaveText(/ loaded\.$/);
  }
  expect(problems).toEqual([]);
});

test("generates CSS the browser accepts in full", async ({ page }) => {
  await open(page);
  for (const preset of PRESETS) {
    await page.getByLabel("Start from").selectOption(preset);
    const css = await codeBlock(page, "Stylesheet").locator("code").textContent();
    // Rules and declarations as written, against what the browser kept after parsing: an
    // unsupported selector drops its rule, an unsupported property its declaration.
    const written = [
      ...(css ?? "").replace(/\/\*[^*]*\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ].map((match) => (match[2] ?? "").split(";").filter((line) => line.includes(":")).length);
    const parsed = await page.evaluate((text) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      return [...sheet.cssRules].map((rule) => (rule as CSSStyleRule).style.length);
    }, css ?? "");
    expect(parsed, preset).toEqual(written);
    expect(written.length, preset).toBeGreaterThanOrEqual(15);
  }
});

test("gives each script its own settings, chosen by language", async ({ page }) => {
  await open(page);
  await chooseFont(page, "Latin", "Google Sans");
  const amharic = await styles(preview(page).locator('[data-sample="article-1-am"]'));
  const english = await styles(preview(page).locator('[data-sample="article-1-en"]'));
  expect(amharic.fontFamily.startsWith("Noto Sans Ethiopic,")).toBe(true);
  expect(english.fontFamily.startsWith("Google Sans,")).toBe(true);
  expect(amharic.lineHeight).toBe(1.8);
  expect(english.lineHeight).toBe(1.5);

  // An English word in an Amharic heading takes the Latin fonts but keeps the heading's weight
  // and doesn't change the height of its line.
  const heading = preview(page).getByRole("heading", { name: /Article 1/ });
  const word = heading.locator('span[lang="en"]');
  const headingStyle = await styles(heading);
  const wordStyle = await styles(word);
  expect(headingStyle.fontWeight).toBe("700");
  expect(headingStyle.lineHeight).toBe(1.4);
  expect(headingStyle.fontFamily.startsWith("Noto Sans Ethiopic,")).toBe(true);
  expect(wordStyle.fontFamily.startsWith("Google Sans,")).toBe(true);
  expect(wordStyle.fontWeight).toBe("700");
  expect(wordStyle.lineHeightPx).toBe(headingStyle.lineHeightPx);

  // The English section's heading uses the Latin heading line height.
  expect(
    (await styles(preview(page).getByRole("heading", { name: "About this text" }))).lineHeight,
  ).toBe(1.2);

  // Sliders change the CSS variables, and the text follows.
  await group(page, "Ethiopic text").getByLabel("Line height", { exact: true }).fill("2.2");
  expect((await styles(preview(page).locator('[data-sample="article-1-am"]'))).lineHeight).toBe(
    2.2,
  );
  expect((await styles(preview(page).locator('[data-sample="article-1-en"]'))).lineHeight).toBe(
    1.5,
  );
});

test("never changes the text direction", async ({ page }) => {
  await open(page);
  // Direction and bidi isolation of every element, with and without the generated stylesheet:
  // the stylesheet must leave both as the browser's defaults (which isolate block elements).
  const bidi = () =>
    preview(page).evaluate((root) =>
      [root, ...root.querySelectorAll("*")].map((element) => {
        const style = getComputedStyle(element);
        return `${element.localName}: ${style.direction} ${style.unicodeBidi}`;
      }),
    );
  const styled = await bidi();
  const sheets = await page.evaluate(() => {
    // adoptedStyleSheets is a live array: read its length before emptying it.
    const count = document.adoptedStyleSheets.length;
    document.adoptedStyleSheets = [];
    return count;
  });
  expect(sheets).toBe(1);
  const unstyled = await bidi();
  expect(styled).toEqual(unstyled);
  expect(styled.every((entry) => entry.includes(": ltr "))).toBe(true);
});

test("draws each script in its own font", async ({ page, browserName }) => {
  test.skip(
    browserName !== "chromium",
    "Uses Chrome's DevTools font report, which only Chromium has.",
  );
  await open(page);
  await chooseFont(page, "Latin", "Google Sans");
  const fonts = (selector: string) => renderedFonts(page, `#typography-preview ${selector}`);

  expect(await fonts('[data-sample="article-1-am"]')).toEqual(["Noto Sans Ethiopic"]);
  expect(await fonts('[data-sample="article-1-en"]')).toEqual(["Google Sans"]);
  // English in an Amharic heading, and Amharic quoted in an English paragraph.
  expect(await fonts('h2 span[lang="en"]')).toEqual(["Google Sans"]);
  expect(await fonts('[data-sample="about"] q')).toEqual(["Noto Sans Ethiopic"]);
  expect(await fonts('[data-sample="about"] abbr')).toEqual(["Google Sans"]);
  // Arabic digits in Amharic text come from the Ethiopic font, which lists them first.
  expect(await fonts('[data-sample="numerals"]')).toEqual(["Noto Sans Ethiopic"]);

  await chooseFont(page, "Ethiopic", "Abyssinica SIL");
  expect(await fonts('[data-sample="article-1-am"]')).toEqual(["Abyssinica SIL"]);
  expect(await fonts('[data-sample="article-1-en"]')).toEqual(["Google Sans"]);
});

test("styles emphasis by the script of the text", async ({ page }) => {
  await open(page, "/typography.html?preset=government-documents");
  const amharic = await styles(preview(page).locator('em[lang="am"]'));
  const english = await styles(preview(page).locator('em:not([lang="am"])'));
  expect([amharic.fontStyle, amharic.fontWeight]).toEqual(["normal", "700"]);
  expect([english.fontStyle, english.fontWeight]).toEqual(["italic", "400"]);

  await group(page, "Ethiopic text").getByLabel("Emphasis (<em>)").selectOption("underline");
  const underlined = await styles(preview(page).locator('em[lang="am"]'));
  expect([underlined.fontStyle, underlined.fontWeight, underlined.textDecorationLine]).toEqual([
    "normal",
    "400",
    "underline",
  ]);
});

/** The last character before each line break of an element's text. */
async function lineEnds(locator: Locator): Promise<string[]> {
  return locator.evaluate((element) => {
    const node = element.firstChild as Text;
    const text = node.data;
    const ends: string[] = [];
    const range = document.createRange();
    let top: number | undefined;
    for (let index = 0; index < text.length; index += 1) {
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const rect = range.getBoundingClientRect();
      if (top !== undefined && rect.top > top + 1) ends.push(text[index - 1] ?? "");
      top = rect.top;
    }
    return ends;
  });
}

test("breaks Ethiopic lines after the wordspace, or anywhere with break-all", async ({ page }) => {
  await open(page);
  const paragraph = preview(page).locator('[data-sample="wordspace"]');
  const normal = await lineEnds(paragraph);
  expect(normal.length).toBeGreaterThan(2);
  for (const end of normal) expect("፡።").toContain(end);

  await group(page, "Ethiopic text").getByLabel("Line breaks").selectOption("break-all");
  const anywhere = await lineEnds(paragraph);
  expect(anywhere.some((end) => !"፡።".includes(end))).toBe(true);
});

test("applies word spacing to spaces, which browsers don't do for the Ethiopic wordspace", async ({
  page,
}) => {
  await open(page);
  const spaced = preview(page).locator('[data-sample="article-1-am"]');
  const wordspace = preview(page).locator('[data-sample="wordspace"]');
  const size = (locator: Locator) =>
    locator.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].map((rect) => Math.round(rect.width));
    });
  const before = [await size(spaced), await size(wordspace)];
  await group(page, "Ethiopic text").getByLabel("Word spacing").fill("0.3");
  const after = [await size(spaced), await size(wordspace)];
  expect(after[0]).not.toEqual(before[0]);
  // CSS Text 3 §7.1 counts U+1361 as a word separator, but Chrome, Firefox and WebKit don't widen
  // it. If this starts failing, a browser has changed: update the wordSpacing note in docs/typography.md.
  expect(after[1]).toEqual(before[1]);
});

/** For each line of an element's text, the space left between its last letter and the line's end. */
async function lineGaps(locator: Locator): Promise<number[]> {
  return locator.evaluate((element) => {
    const node = element.firstChild as Text;
    const style = getComputedStyle(element);
    const end =
      element.getBoundingClientRect().right -
      parseFloat(style.paddingRight) -
      parseFloat(style.borderRightWidth);
    const rights: number[] = [];
    const range = document.createRange();
    let top: number | undefined;
    for (let index = 0; index < node.data.length; index += 1) {
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (top === undefined || rect.top > top + 1) rights.push(rect.right);
      else rights[rights.length - 1] = Math.max(rights.at(-1) ?? 0, rect.right);
      top = rect.top;
    }
    return rights.map((right) => Math.round(end - right));
  });
}

test("justifies text at spaces, which browsers don't do at the Ethiopic wordspace", async ({
  page,
}) => {
  await open(page);
  await group(page, "Alignment").getByLabel("Paragraphs").selectOption("justify");
  const spaced = await lineGaps(preview(page).locator('[data-sample="article-1-am"]'));
  const wordspace = await lineGaps(preview(page).locator('[data-sample="wordspace"]'));
  expect(spaced.length).toBeGreaterThan(1);
  expect(wordspace.length).toBeGreaterThan(2);
  // Every line but the last reaches the end of the line when justified...
  for (const gap of spaced.slice(0, -1)) expect(gap).toBeLessThanOrEqual(1);
  // ...but text that separates words with ፡ alone isn't stretched (ELReq §3.3.6). If this starts
  // failing, a browser has changed: update "Don't justify" in docs/typography.md.
  expect(Math.max(...wordspace.slice(0, -1))).toBeGreaterThan(4);
});

test("measures letter heights for the font pair", async ({ page }) => {
  await open(page);
  const ratio = await page.locator('[data-height="ratio"]').textContent();
  const percent = Number.parseInt(ratio ?? "", 10);
  // Noto Sans Ethiopic: ን and its Latin Z are both about 0.72 em tall.
  expect(percent).toBeGreaterThanOrEqual(90);
  expect(percent).toBeLessThanOrEqual(110);
});

test("writes the code for the current settings", async ({ page, context, browserName }) => {
  const readCopied = await captureClipboard(page, context, browserName);
  await open(page, "/typography.html?preset=editorial");
  await expect(codeBlock(page, "JavaScript")).toContainText(
    'createTypography({ preset: "editorial" })',
  );
  await group(page, "Ethiopic text").getByLabel("Line height", { exact: true }).fill("2.1");
  await expect(codeBlock(page, "JavaScript")).toContainText(
    'createTypography({ preset: "editorial", ethiopic: { lineHeight: 2.1 } })',
  );
  await expect(codeBlock(page, "Stylesheet")).toContainText("--ethiopic-line-height: 2.1;");
  await codeBlock(page, "Stylesheet").getByRole("button", { name: "Copy" }).click();
  const copied = await readCopied();
  expect(copied).toContain("/* @ethiopic/typography, preset editorial. */");
  expect(copied).toContain('--ethiopic-font-family: "Noto Serif Ethiopic"');
  expect(copied).toContain(":where([lang]:is(:lang(am), :lang(ti)");

  await page.getByRole("button", { name: "Reset to the preset" }).click();
  await expect(codeBlock(page, "JavaScript")).toContainText(
    'createTypography({ preset: "editorial" })',
  );
});

for (const scheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ["/typography.html", "/typography.html?preset=editorial"]) {
      await open(page, path);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations,
        `${path}: ${results.violations.map((v) => v.id).join(", ")}`,
      ).toEqual([]);
    }
  });
}

test("fits a 320px-wide phone screen for every preset", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const preset of PRESETS) {
    await open(page, `/typography.html?preset=${preset}`);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      preset,
    ).toBeLessThanOrEqual(320);
  }
});
