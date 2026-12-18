import { expect, test } from "@playwright/test";
import { URLS, expectAccessible, watchPage } from "./support.js";

const url = URLS.nextJs;

test("the server sends the page ready to read, Ethiopic numerals included", async ({ request }) => {
  const response = await request.get(url);
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toMatch(
    /id="server-rendered"[^>]*>Rendered on the server in <span lang="am">[፩-፼]+<\/span>/u,
  );
  expect(html).toContain('<textarea id="message"');
  // The keyboard is attached in the browser, never on the server.
  expect(html).toContain('data-keyboard="waiting"');
});

test("after hydration, the keyboard types in the controlled textarea", async ({ page }) => {
  const problems = watchPage(page, url);
  await page.goto(url);
  const message = page.getByLabel("Message");
  await expect(message).toHaveAttribute("data-keyboard", "attached");
  await message.pressSequentially("selam");
  await expect(message).toHaveValue("ሰላም");
  await expect(page.locator("#counts")).toHaveText("Characters: 3");

  const toggle = page.getByRole("button", { name: "Ethiopic typing" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await message.pressSequentially(" sa");
  await expect(message).toHaveValue("ሰላም sa");
  expect(problems).toEqual([]);
});

test("the typography stylesheet generated at build time applies", async ({ page }) => {
  await page.goto(url);
  const lineHeight = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--ethiopic-line-height").trim(),
  );
  expect(lineHeight).toBe("1.9");
});

test("has no detectable accessibility problems", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByLabel("Message")).toHaveAttribute("data-keyboard", "attached");
  await expectAccessible(page);
});
