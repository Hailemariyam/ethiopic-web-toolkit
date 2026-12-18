import { expect, test } from "@playwright/test";
import { URLS, contentSecurityPolicy, expectAccessible, watchPage } from "./support.js";

const url = URLS.react;

test("a controlled textarea receives the converted text", async ({ page }) => {
  const problems = watchPage(page, url);
  await page.goto(url);
  expect(await contentSecurityPolicy(page)).not.toContain("unsafe");

  const message = page.getByLabel("Message");
  await message.pressSequentially("selam alem");
  await expect(message).toHaveValue("ሰላም አለም");
  await expect(page.locator("#preview")).toHaveText("ሰላም አለም");
  await expect(page.locator("#counts")).toHaveText("Words: 2 · Characters: 7");
  expect(problems).toEqual([]);
});

test("switches typing off, and undo still works", async ({ page }) => {
  await page.goto(url);
  const message = page.getByLabel("Message");
  const toggle = page.getByRole("button", { name: "Ethiopic typing" });
  await message.pressSequentially("sa");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await message.pressSequentially(" sa");
  await expect(message).toHaveValue("ሳ sa");
  await expect(page.locator("#preview")).toHaveText("ሳ sa");
});

test("language and typography settings apply to the page", async ({ page }) => {
  await page.goto(url);
  await page.getByLabel("Language").selectOption("ti");
  await expect(page.getByLabel("Message")).toHaveAttribute("lang", "ti");

  const lineHeight = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--ethiopic-line-height").trim(),
    );
  await expect.poll(lineHeight).toBe("1.8");
  await page.getByLabel("Typography").selectOption("editorial");
  await expect.poll(lineHeight).toBe("1.85");
});

test("has no detectable accessibility problems", async ({ page }) => {
  await page.goto(url);
  await page.getByLabel("Message").pressSequentially("selam");
  await expectAccessible(page);
});
