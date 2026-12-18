import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// Live typing with @ethiopic/keyboard in a real browser: keystrokes, the caret and the
// selection, undo, paste, input method composition and contenteditable (SRS §7.2, §7.4, §16.1).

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

const field = (page: Page) => page.locator("#typing-field");
const editable = (page: Page) => page.locator("#typing-editable");

async function open(page: Page) {
  await page.goto("/keyboard.html");
  await expect(page.locator("#keyboard-status")).toHaveText(/Ethiopic typing is on/);
}

async function select(page: Page, start: number, end = start) {
  await field(page).evaluate(
    (element: HTMLTextAreaElement, [from, to]) => element.setSelectionRange(from, to),
    [start, end] as const,
  );
}

const caret = (page: Page) =>
  field(page).evaluate((element: HTMLTextAreaElement) => [
    element.selectionStart,
    element.selectionEnd,
  ]);

test("types under the CSP without errors or third-party requests", async ({ page, baseURL }) => {
  const problems = watchPage(page, baseURL ?? "");
  await open(page);
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(csp).toContain("require-trusted-types-for 'script'");
  await field(page).click();
  await page.keyboard.type("selam ityoPya");
  await editable(page).click();
  await page.keyboard.type("Tiena ysTlN");
  expect(problems).toEqual([]);
});

test("converts keystrokes in a text field, reporting each change", async ({ page }) => {
  await open(page);
  await field(page).evaluate((element: HTMLTextAreaElement) => {
    const values: string[] = [];
    element.addEventListener("input", () => values.push(element.value));
    Object.assign(window, { inputValues: values });
  });
  await field(page).click();
  await page.keyboard.type("sa");
  // Frameworks bind to input events: each keystroke must produce one with the new value.
  expect(
    await page.evaluate(() => (window as unknown as { inputValues: string[] }).inputValues),
  ).toEqual(["ስ", "ሳ"]);
  await page.keyboard.type("lam:: ityoPya, adis abeba:: Tiena ysTlN");
  const expected = "ሳላም። ኢትዮጵያ፣ አዲስ አበባ። ጤና ይስጥልኝ";
  await expect(field(page)).toHaveValue(expected);
  expect(await caret(page)).toEqual([expected.length, expected.length]);
});

test("composes with the text before the caret and keeps the text after it", async ({ page }) => {
  await open(page);
  await field(page).fill("ሰላም");
  await select(page, 0);
  await page.keyboard.type("Tiena ");
  await expect(field(page)).toHaveValue("ጤና ሰላም");
  expect(await caret(page)).toEqual([3, 3]);
  // Typing after text that was already there continues it: ስ + a gives ሳ.
  await field(page).fill("ስ");
  await page.keyboard.press("End");
  await page.keyboard.type("a");
  await expect(field(page)).toHaveValue("ሳ");
});

test("replaces the selection", async ({ page }) => {
  await open(page);
  await field(page).fill("ሰላም ዓለም");
  await select(page, 4, 8);
  await page.keyboard.type("ityoPya");
  await expect(field(page)).toHaveValue("ሰላም ኢትዮጵያ");
  await select(page, 0, 3);
  await page.keyboard.type("Tiena");
  await expect(field(page)).toHaveValue("ጤና ኢትዮጵያ");
});

test("deletes whole syllables and undoes one keystroke at a time", async ({
  page,
  browserName,
}) => {
  await open(page);
  await field(page).click();
  await page.keyboard.type("selam");
  await expect(field(page)).toHaveValue("ሰላም");
  await page.keyboard.press("Backspace");
  await expect(field(page)).toHaveValue("ሰላ");
  await page.keyboard.press("ControlOrMeta+z");
  if (browserName === "webkit") {
    // WebKit puts a deletion in the same undo step as the typing just before it, as it does
    // for ordinary typing: one undo takes back the Backspace and the m.
    await expect(field(page)).toHaveValue("ሰላ");
  } else {
    await expect(field(page)).toHaveValue("ሰላም");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(field(page)).toHaveValue("ሰላ");
  }
  // Undoing a vowel takes the syllable back to the consonant typed before it.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(field(page)).toHaveValue("ሰል");
});

test("keeps keys apart with an apostrophe", async ({ page }) => {
  await open(page);
  await field(page).click();
  await page.keyboard.type("s'a gebr'iel");
  await expect(field(page)).toHaveValue("ስአ ገብርኤል");
});

test("leaves input method composition alone", async ({ page, browserName }) => {
  test.skip(
    browserName !== "chromium",
    "Input methods are simulated through the Chrome DevTools Protocol.",
  );
  await open(page);
  await field(page).click();
  const client = await page.context().newCDPSession(page);
  // An input method composing Latin text, then one composing Ethiopic text.
  await client.send("Input.imeSetComposition", { text: "s", selectionStart: 1, selectionEnd: 1 });
  await client.send("Input.imeSetComposition", { text: "sa", selectionStart: 2, selectionEnd: 2 });
  await client.send("Input.insertText", { text: "sa" });
  await client.send("Input.imeSetComposition", { text: "ሰ", selectionStart: 1, selectionEnd: 1 });
  await client.send("Input.insertText", { text: "ሰ" });
  await expect(field(page)).toHaveValue("saሰ");
  // Typing continues normally afterwards.
  await page.keyboard.type(" sa");
  await expect(field(page)).toHaveValue("saሰ ሳ");
});

test("leaves text inserted in one piece and Ethiopic keystrokes alone", async ({ page }) => {
  await open(page);
  await field(page).click();
  // Text inserted in one piece, as dictation and emoji pickers do, then Ethiopic keystrokes.
  await page.keyboard.insertText("ሰላም sa");
  await page.keyboard.type(" ዓለም");
  await expect(field(page)).toHaveValue("ሰላም sa ዓለም");
  // Typing continues normally afterwards.
  await page.keyboard.type(" sa");
  await expect(field(page)).toHaveValue("ሰላም sa ዓለም ሳ");
});

test("switches between Ethiopic and Latin typing", async ({ page }) => {
  await open(page);
  const toggle = page.getByRole("button", { name: "Ethiopic typing" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#keyboard-status")).toHaveText(/Ethiopic typing is off/);
  await field(page).click();
  await page.keyboard.type("sa ");
  await toggle.click();
  await field(page).click();
  await page.keyboard.press("End");
  await page.keyboard.type("sa");
  await expect(field(page)).toHaveValue("sa ሳ");
});

test("keeps pasted text unless asked to convert it", async ({ page }) => {
  await open(page);
  // Copy Latin text with the page's own copy command, which works in every engine without
  // clipboard permissions.
  await page.getByRole("button", { name: "Ethiopic typing" }).click();
  await field(page).click();
  await page.keyboard.type("selam ");
  await page.getByRole("button", { name: "Ethiopic typing" }).click();
  await field(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+c");
  await page.keyboard.press("End");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(field(page)).toHaveValue("selam selam ");
  await page.getByLabel("Convert pasted text").check();
  await field(page).click();
  await page.keyboard.press("End");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(field(page)).toHaveValue("selam selam ሰላም ");
  // A converted paste is one undo step.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(field(page)).toHaveValue("selam selam ");
});

test("converts typing in a contenteditable element without adding markup", async ({ page }) => {
  await open(page);
  await editable(page).click();
  await page.keyboard.type("selam ityoPya");
  await expect(editable(page)).toHaveText("ሰላም ኢትዮጵያ");
  expect(await editable(page).evaluate((element) => element.innerHTML)).toBe("ሰላም ኢትዮጵያ");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editable(page)).toHaveText("ሰላም ኢትዮጵይ");
});

test("shows the Unicode characters of the text typed last", async ({ page }) => {
  await open(page);
  await field(page).click();
  await page.keyboard.type("sa 1");
  const items = page.locator("#character-list li");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toHaveText(/ሳU\+1233Ethiopic/);
  await expect(items.nth(1)).toHaveText(/spaceU\+0020Basic Latin/);
  await expect(page.locator("#escaped-text")).toHaveText('"\\u1233 1"');
  await editable(page).click();
  // An Ethiopic keystroke composes too: ጙ + a is the labiovelar ጟ.
  await page.keyboard.type("ጙa");
  await expect(page.locator("#character-summary")).toHaveText(/in the editable area/);
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toHaveText(/ጟU\+131FEthiopic/);
});

test("converts text programmatically, as typing would", async ({ page }) => {
  await open(page);
  await expect(page.locator("#convert-output")).toHaveText("ሰላም። ጤና ይስጥልኝ። ኢትዮጵያ፣ አዲስ አበባ።");
  await page.getByLabel("Typed text").fill("#1 sa");
  await expect(page.locator("#convert-output")).toHaveText("፩ ሳ");
});

test("charts every consonant key and states the layout's status", async ({ page }) => {
  await open(page);
  await expect(page.locator(".key-chart tbody tr")).toHaveCount(32);
  await expect(page.locator("#verification-status")).toHaveText("Verified");
  await expect(
    page.getByRole("link", { name: "https://keyboards.ethiopic.org/specification/" }),
  ).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    await field(page).click();
    await page.keyboard.type("selam");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations, results.violations.map((v) => v.id).join(", ")).toEqual([]);
  });
}

test("fits a 320px-wide phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
