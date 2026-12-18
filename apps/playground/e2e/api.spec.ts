import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { captureClipboard } from "./clipboard.js";

async function open(page: Page, query = ""): Promise<void> {
  await page.goto(`/api.html${query}`);
  await expect(page.locator("#api-output")).not.toBeEmpty();
}

test("runs under the CSP without errors or third-party requests", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("request", (request) => {
    if (!request.url().startsWith("http://localhost:4173/")) problems.push(request.url());
  });
  await open(page);
  expect(problems).toEqual([]);
});

test("calls a function on the input as it is typed", async ({ page }) => {
  await open(page);
  await expect(page.locator("#api-call")).toHaveText(
    'convertText("selam:: Tiena ysTlN", { layout: "amharic-mnemonic" })',
  );
  await expect(page.locator("#api-output")).toHaveText('"ሰላም። ጤና ይስጥልኝ"');
  await page.getByLabel("Keys").fill("ityoPya");
  await expect(page.locator("#api-output")).toHaveText('"ኢትዮጵያ"');
});

test("switches functions, with a sample for each, and shows errors", async ({ page }) => {
  await open(page);
  await page.getByLabel("Function", { exact: true }).selectOption("formatEthiopicNumber");
  await expect(page.locator("#api-output")).toHaveText('"፲፱፻፹፬"');
  await page.getByLabel("Number", { exact: true }).fill("0");
  await expect(page.locator("#api-output")).toContainText("EthiopicError (INVALID_VALUE)");
  await expect(page.locator(".api-output")).toHaveClass(/api-error/);
  await page.getByLabel("Number", { exact: true }).fill("100000000000000000000");
  await expect(page.locator("#api-call")).toHaveText(
    "formatEthiopicNumber(100000000000000000000n)",
  );
  await expect(page.locator(".api-output")).not.toHaveClass(/api-error/);
  await page.getByLabel("Function", { exact: true }).selectOption("splitWords");
  await expect(page.locator("#api-output")).toContainText('"ዓ.ም."');
  expect(new URL(page.url()).searchParams.get("fn")).toBe("splitWords");
});

test("opens on the function and framework named in the address", async ({ page }) => {
  await open(page, "?fn=isEthiopic&framework=vue");
  await expect(page.getByLabel("Function", { exact: true })).toHaveValue("isEthiopic");
  await expect(page.locator("#api-output")).toHaveText("true");
  await expect(page.locator("#integration-code")).toContainText("Message.vue");
});

test("writes integration code for the chosen framework and settings", async ({ page }) => {
  await open(page);
  const code = page.locator("#integration-code");
  await expect(code).toContainText("pnpm add @ethiopic/react @ethiopic/typography");
  await expect(code).toContainText('useEthiopicKeyboard({ layout: "amharic-mnemonic" })');
  await page.getByLabel("Framework").selectOption("next");
  await expect(code).toContainText('"use client";');
  await page.getByLabel("Package manager").selectOption("npm");
  await expect(code).toContainText("npm install @ethiopic/react");
  await page.getByLabel("Language").selectOption("om");
  await expect(code).toContainText('<html lang="om-Ethi">');
  await page.getByLabel("Typography preset").selectOption("educational");
  await expect(code).toContainText('createTypography({ preset: "educational" })');
  await expect(page.locator("#typography-code")).toContainText('preset: "educational"');
  await page.getByLabel("Framework").selectOption("element");
  await expect(code).toContainText('<ethiopic-keyboard layout="amharic-mnemonic">');
});

test("copies the code", async ({ page, context, browserName }) => {
  const readCopied = await captureClipboard(page, context, browserName);
  await open(page);
  const install = page.locator(".code-block", { hasText: "Install" }).first();
  await install.getByRole("button", { name: "Copy" }).click();
  await expect(install.getByRole("status")).not.toBeEmpty();
  expect(await readCopied()).toBe("pnpm add @ethiopic/react @ethiopic/typography");
});

for (const scheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems (${scheme})`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("fits a 320px-wide phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
