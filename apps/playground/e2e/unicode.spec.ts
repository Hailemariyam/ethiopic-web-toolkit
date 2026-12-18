import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// The Unicode playground (SRS §10.3): inspecting text with @ethiopic/text-utils in a browser.

const input = (page: Page) => page.locator("#unicode-input");

async function open(page: Page, sample = "mixed") {
  await page.goto(`/unicode.html?sample=${sample}`);
  await expect(page.locator("#count-code-points")).not.toBeEmpty();
}

async function setText(page: Page, text: string) {
  await input(page).fill(text);
}

test("runs under the CSP without errors or third-party requests", async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL ?? "").origin) {
      problems.push(`third-party request: ${request.url()}`);
    }
  });
  for (const sample of ["mixed", "marks", "problems", "numerals"]) await open(page, sample);
  expect(problems).toEqual([]);
});

test("counts code points, UTF-16 units and user-perceived characters", async ({ page }) => {
  await open(page);
  await setText(page, "ሰ፟ላም \u{1e7e0}");
  await expect(page.locator("#count-code-points")).toHaveText("6");
  await expect(page.locator("#count-units")).toHaveText("7");
  await expect(page.locator("#count-graphemes")).toHaveText("5");
  await expect(page.locator("#is-ethiopic")).toHaveText("Yes");
  await setText(page, "ሰላም hello");
  await expect(page.locator("#is-ethiopic")).toHaveText("No");
  await expect(page.locator("#ethiopic-ratio")).toHaveText("38%");
});

test("names each character from the Unicode Character Database", async ({ page }) => {
  await open(page);
  await setText(page, "ሷ፼ a");
  const rows = page.locator("#character-rows tr");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("U+1237");
  await expect(rows.nth(0)).toContainText("ETHIOPIC SYLLABLE SWA");
  await expect(rows.nth(0)).toContainText("order 8");
  await expect(rows.nth(1)).toContainText("ETHIOPIC NUMBER TEN THOUSAND");
  await expect(rows.nth(1)).toContainText("value 10000");
  await expect(rows.nth(2)).toContainText("space");
  await expect(rows.nth(3)).toContainText("Ll");
});

test("reports problems in the text", async ({ page }) => {
  await open(page, "problems");
  const issues = page.locator("#issues li");
  await expect(issues).toHaveCount(4);
  await expect(issues.nth(0)).toContainText("defective-combining-sequence");
  await expect(issues.nth(1)).toContainText("unassigned-ethiopic");
  await expect(issues.nth(2)).toContainText("lone-surrogate");
  await expect(issues.nth(3)).toContainText("split-full-stop");
  await setText(page, "ሰላም");
  await expect(page.locator("#issues")).toHaveText("No problems found.");
});

test("normalizes, repairing full stops only when asked", async ({ page }) => {
  await open(page);
  await setText(page, "ሰላም፡፡");
  await expect(page.locator("#normalized-output")).toHaveText("ሰላም፡፡");
  await expect(page.locator("#normalized-note")).toContainText("Unchanged");
  await page.locator("#repair-full-stops").check();
  await expect(page.locator("#normalized-output")).toHaveText("ሰላም።");
  await expect(page.locator("#normalized-note")).toContainText("Changed");
});

test("finds and converts Ethiopic numerals", async ({ page }) => {
  await open(page, "numerals");
  const rows = page.locator("#numbers-found tbody tr");
  await expect(rows).toHaveCount(10);
  await expect(rows.nth(4)).toContainText("1984");
  await expect(rows.nth(8)).toContainText("non-canonical");
  await expect(rows.nth(9)).toContainText("malformed");
  await expect(page.locator("#number-output")).toHaveText("፳፻፲፰");
  await page.locator("#number-input").fill("1000000");
  await expect(page.locator("#number-output")).toHaveText("፻፼");
  await page.locator("#number-input").fill("0");
  await expect(page.locator("#number-output")).toContainText("no zero");
  await expect(page.locator("#numeral-output")).toHaveText("1,984");
  await page.locator("#numeral-input").fill("፩፪");
  await expect(page.locator("#numeral-output")).toHaveText("Not a number in Ethiopic numerals.");
});

test("splits words, sentences and script runs", async ({ page }) => {
  await open(page);
  await setText(page, "ሰላም፡ዓለም። በ፲፱፻፹፬ ዓ.ም. ተወለደ፡፡ Hello! ok");
  await expect(page.locator("#word-list li")).toHaveText([
    "ሰላም",
    "ዓለም",
    "በ፲፱፻፹፬",
    "ዓ.ም.",
    "ተወለደ",
    "Hello",
    "ok",
  ]);
  await expect(page.locator("#sentence-list li")).toHaveText([
    "ሰላም፡ዓለም።",
    "በ፲፱፻፹፬ ዓ.ም. ተወለደ፡፡",
    "Hello!",
    "ok",
  ]);
  const runs = page.locator("#run-list li");
  await expect(runs).toHaveCount(2);
  await expect(runs.nth(0)).toHaveAttribute("lang", "am");
  await expect(runs.nth(1)).toHaveAttribute("lang", "en");
  await page.locator("#language-select").selectOption("ti");
  await expect(runs.nth(0)).toHaveAttribute("lang", "ti");
});

for (const scheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const sample of ["mixed", "problems", "numerals"]) {
      await open(page, sample);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations, results.violations.map((v) => v.id).join(", ")).toEqual([]);
    }
  });
}

test("fits a 320px-wide phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const sample of ["mixed", "marks", "problems", "numerals"]) {
    await open(page, sample);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      sample,
    ).toBeLessThanOrEqual(320);
  }
});
