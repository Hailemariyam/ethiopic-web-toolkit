import { expect, test } from "@playwright/test";
import {
  URLS,
  contentSecurityPolicy,
  expectAccessible,
  expectEthiopicFont,
  watchPage,
} from "./support.js";

const url = URLS.vanillaJs;

test("types Ethiopic under a strict Content-Security-Policy, without errors", async ({ page }) => {
  const problems = watchPage(page, url);
  await page.goto(url);
  const csp = await contentSecurityPolicy(page);
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toContain("unsafe");

  const message = page.getByLabel("Message");
  await message.pressSequentially("selam alem");
  await expect(message).toHaveValue("ሰላም አለም");
  await expect(page.locator("#word-count")).toHaveText("2");
  await expect(page.locator("#character-count")).toHaveText("7");
  await expect(page.locator("#script")).toHaveText("ethiopic");
  await expectEthiopicFont(page);
  expect(problems).toEqual([]);
});

test("switches Ethiopic typing off and on", async ({ page }) => {
  await page.goto(url);
  const message = page.getByLabel("Message");
  const toggle = page.getByRole("button", { name: "Ethiopic typing" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await message.pressSequentially("sa ");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await message.pressSequentially("sa");
  await expect(message).toHaveValue("sa ሳ");
});

test("the custom element types in the field inside it", async ({ page }) => {
  await page.goto(url);
  const name = page.getByLabel("Name");
  await name.pressSequentially("abebe");
  await expect(name).toHaveValue("አበበ");
});

test("shows a number in Ethiopic numerals", async ({ page }) => {
  await page.goto(url);
  const numerals = page.locator("#numerals");
  await expect(numerals).toHaveText("፳፻፳፮");
  await page.getByLabel("Number").fill("1990");
  await expect(numerals).toHaveText("፲፱፻፺");
  await page.getByLabel("Number").fill("0");
  await expect(numerals).toHaveText("Enter a whole number from 1 up.");
});

test("has no detectable accessibility problems", async ({ page }) => {
  await page.goto(url);
  await page.getByLabel("Message").pressSequentially("selam");
  await expectAccessible(page);
});
