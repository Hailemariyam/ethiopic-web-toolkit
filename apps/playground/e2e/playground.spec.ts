import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { captureClipboard } from "./clipboard.js";

const WEB_FONTS = [
  "Noto Sans Ethiopic",
  "Noto Serif Ethiopic",
  "Menbere",
  "Abyssinica SIL",
  "Hibur Mono",
  "Agbalumo",
  "Google Sans",
];

/** Fails the test on console errors (CSP and Trusted Types violations log there) and requests to other origins. */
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

async function chooseFont(page: Page, family: string) {
  await page.getByRole("radio", { name: new RegExp(`^${family}\\b`) }).check();
  await expect(page.getByRole("heading", { level: 2, name: family })).toBeVisible();
}

async function expectLoaded(page: Page, family: string) {
  await expect(page.getByRole("status").first()).toHaveText(new RegExp(`^${family} loaded`));
  const loaded = await page.evaluate(
    (name) =>
      [...document.fonts].filter(
        (face) => face.family.replaceAll('"', "") === name && face.status === "loaded",
      ).length,
    family,
  );
  expect(loaded).toBeGreaterThan(0);
  expect(await page.evaluate((name) => document.fonts.check(`16px "${name}"`, "ሀ"), family)).toBe(
    true,
  );
}

test("loads every web font from this origin, under the CSP, without errors", async ({
  page,
  baseURL,
}) => {
  const problems = watchPage(page, baseURL ?? "");
  await page.goto("/");
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(csp).toContain("require-trusted-types-for 'script'");
  for (const family of WEB_FONTS) {
    await chooseFont(page, family);
    await expectLoaded(page, family);
  }
  for (const family of ["Kefa", "Ebrima", "Nyala"]) {
    await chooseFont(page, family);
    await expect(page.getByRole("status").first()).toContainText(family);
  }
  expect(problems).toEqual([]);
});

test("filters the font list", async ({ page }) => {
  await page.goto("/");
  const options = page.getByRole("radio");
  await expect(options).toHaveCount(10);
  await page.getByLabel("Category").selectOption("monospace");
  await expect(options).toHaveCount(1);
  await expect(page.getByRole("radio", { name: /^Hibur Mono/ })).toBeVisible();
  await page.getByLabel("Category").selectOption("");
  await page.getByLabel("Supports").selectOption("byn");
  await expect(options).toHaveCount(7);
  await page.getByLabel("Every Ethiopic character").check();
  await expect(options).toHaveCount(6);
  await expect(page.getByRole("radio", { name: /^Google Sans/ })).toHaveCount(0);
  await page.getByLabel("Category").selectOption("display");
  await page.getByLabel("Variable fonts only").check();
  await expect(page.getByText("No font matches these filters.")).toBeVisible();
});

test("adapts the controls to the font's axes and styles", async ({ page }) => {
  await page.goto("/?font=abyssinica-sil");
  await expect(page.getByRole("slider", { name: "Weight" })).toBeDisabled();
  await expect(page.getByRole("slider", { name: "Width" })).toHaveCount(0);
  await expect(page.getByText("has one weight")).toBeVisible();

  await chooseFont(page, "Noto Sans Ethiopic");
  await expect(page.getByRole("slider", { name: "Weight" })).toBeEnabled();
  await expect(page.getByRole("slider", { name: "Width" })).toHaveAttribute("min", "62.5");
  await page.getByRole("slider", { name: "Width" }).fill("75");
  await expect(page.locator("#preview-text")).toHaveCSS("font-stretch", "75%");
  await page.getByRole("slider", { name: "Weight" }).fill("850");
  await expect(page.locator("#preview-text")).toHaveCSS("font-weight", "850");

  await chooseFont(page, "Google Sans");
  // 850 is outside Google Sans's 400–700 axis: the weight is clamped.
  await expect(page.getByRole("slider", { name: "Weight" })).toHaveValue("700");
  await page.getByLabel("Italic").check();
  await expect(page.locator("#preview-text")).toHaveCSS("font-style", "italic");
});

test("marks characters a font lacks", async ({ page }) => {
  await page.goto("/?font=google-sans");
  await page.getByLabel("Block").selectOption("ethiopic-extended-b");
  await expect(page.locator(".char.missing")).toHaveCount(28);
  await expect(
    page.getByText("28 of 28 characters in this block aren't in Google Sans"),
  ).toBeVisible();
  await chooseFont(page, "Noto Sans Ethiopic");
  await expect(page.locator(".char")).toHaveCount(28);
  await expect(page.locator(".char.missing")).toHaveCount(0);
});

test("labels text with its language", async ({ page }) => {
  await page.goto("/?sample=mixed-am-en");
  await expect(page.locator('#preview-text span[lang="am"]')).toHaveCount(1);
  await expect(page.locator('#preview-text span[lang="en"]')).toHaveCount(1);
  await expect(page.locator(".char-grid")).toHaveAttribute("lang", "und-Ethi");
  await page.getByLabel("Sample").selectOption("custom");
  await page.getByLabel("Language of the text").selectOption("ti");
  await page.getByLabel("Text", { exact: true }).fill("ሰላም");
  await expect(page.locator("#preview-text")).toHaveAttribute("lang", "ti");
  await expect(page.locator("#preview-text")).toHaveText("ሰላም");
});

test("states each licence's obligations", async ({ page }) => {
  await page.goto("/?font=abyssinica-sil");
  const license = page.locator("#license");
  await expect(license.getByRole("note")).toContainText(
    "Reserved Font Names: “Abyssinica”, “SIL”.",
  );
  await expect(license).toContainText("Redistributable");
  await chooseFont(page, "Nyala");
  await expect(license).toContainText("Use only");
  await expect(license).toContainText("Don't host or ship the file");
  await expect(page.locator("#usage")).not.toContainText("@font-face");
});

test("copies ready-to-use CSS", async ({ page, context, browserName }) => {
  const readCopied = await captureClipboard(page, context, browserName);
  await page.goto("/?font=menbere");
  const block = page.locator(".code-block", { hasText: "Self-hosted @font-face" });
  await block.getByRole("button", { name: "Copy" }).click();
  await expect(block.getByRole("status")).toHaveText("Copied.");
  const copied = await readCopied();
  expect(copied).toContain('font-family: "Menbere";');
  expect(copied).toContain("font-weight: 100 700;");
  expect(copied).toContain("unicode-range: U+030E, U+1200-139F");
});

for (const scheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems (${scheme})`, async ({ page }) => {
    test.slow(); // Checks every page of the app.
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of [
      "/",
      "/?font=abyssinica-sil",
      "/?font=nyala",
      "/?font=google-sans&sample=custom",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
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

test("fits a 320px-wide phone screen for every font", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const id of ["noto-sans-ethiopic", "abyssinica-sil", "hibur-mono", "google-sans", "nyala"]) {
    await page.goto(`/?font=${id}`);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), id).toBeLessThanOrEqual(
      320,
    );
  }
});
