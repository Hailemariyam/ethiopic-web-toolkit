import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  URLS,
  contentSecurityPolicy,
  expectAccessible,
  expectEthiopicFont,
  watchPage,
} from "./support.js";

const url = URLS.governmentPortal;

async function fillValidForm(page: Page): Promise<void> {
  await page.getByLabel("Given name").pressSequentially("abebe");
  await page.getByLabel(/\bFather's name/).pressSequentially("kebede");
  await page.getByLabel("Grandfather's name").pressSequentially("tesema");
  const address = page.getByLabel("Address");
  await address.pressSequentially("adis abeba");
  // Pasted text, which the keyboard leaves alone, with two wordspaces for a full stop.
  await address.focus();
  await page.keyboard.insertText(" ቦሌ፡፡");
  await page.getByLabel("Full name in Latin letters").fill("Abebe Kebede Tesema");
  await page.getByLabel("Year of birth").fill("1990");
}

test("says plainly that it is a demonstration, not a government service", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByRole("note")).toContainText("Demonstration only.");
  await expect(page.getByRole("note")).toContainText("This is not a government service.");
  // Even a script error couldn't send the form anywhere.
  expect(await contentSecurityPolicy(page)).toContain("form-action 'none'");
});

test("lists every problem in a summary that links to the fields", async ({ page }) => {
  const problems = watchPage(page, url);
  await page.goto(url);
  await page.getByRole("button", { name: /Check your answers/ }).click();

  const summary = page.locator("#error-summary");
  await expect(summary).toBeVisible();
  await expect(summary).toBeFocused();
  // Every required field; the phone number is optional.
  await expect(summary.getByRole("link")).toHaveCount(6);
  await expect(page.getByLabel("Given name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Given name")).toHaveAccessibleDescription(
    "ይህ መረጃ ያስፈልጋል። Enter this information.",
  );
  await expect(page.getByLabel("Phone number")).not.toHaveAttribute("aria-invalid");

  await summary.getByRole("link", { name: /Year of birth/ }).click();
  await expect(page.getByLabel("Year of birth")).toBeFocused();
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("asks for Ethiopic script where the form needs it", async ({ page }) => {
  await page.goto(url);
  await fillValidForm(page);
  await page.getByRole("button", { name: "Ethiopic typing" }).click();
  const given = page.getByLabel("Given name");
  await given.fill("");
  await given.pressSequentially("Abebe");
  await expect(given).toHaveValue("Abebe");
  await page.getByLabel("Phone number").fill("12-34");
  await page.getByRole("button", { name: /Check your answers/ }).click();

  const summary = page.locator("#error-summary");
  await expect(summary.getByRole("link")).toHaveCount(2);
  await expect(summary).toContainText("Write this in Ethiopic script.");
  await expect(summary).toContainText("Enter a phone number of 7 to 15 digits");
});

test("shows the answers on the page and sends nothing", async ({ page }) => {
  const problems = watchPage(page, url);
  await page.goto(url);
  await fillValidForm(page);
  await expect(page.locator("#birth-year-numerals")).toHaveText("፲፱፻፺");
  await expectEthiopicFont(page);

  const requests: string[] = [];
  page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
  await page.getByRole("button", { name: /Check your answers/ }).click();

  const review = page.getByRole("region", { name: /Your answers/ });
  await expect(review).toBeFocused();
  await expect(review).toContainText("Nothing has been sent");
  const answers = review.locator("dd");
  await expect(answers).toHaveText([
    "አበበ",
    "ከበደ",
    "ተሰማ",
    // The two pasted wordspaces became one full stop.
    "አዲስ አበባ ቦሌ።",
    "Abebe Kebede Tesema",
    "1990 (፲፱፻፺)",
    "–",
  ]);
  await expect(page.locator("#error-summary")).toBeHidden();
  expect(requests).toEqual([]);
  await expectAccessible(page);
  expect(problems).toEqual([]);
});
