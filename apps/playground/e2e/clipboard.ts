import type { BrowserContext, Page } from "@playwright/test";

/**
 * Lets a test read what the page copies. Chromium grants tests real clipboard access. Firefox
 * and WebKit can't grant clipboard-read to automated tests, so there the page's
 * `navigator.clipboard.writeText` is replaced, before the page loads, by a recorder: the test
 * still checks what the page copies, but not the browser's clipboard itself.
 *
 * @returns A function that reads the text copied last.
 */
export async function captureClipboard(
  page: Page,
  context: BrowserContext,
  browserName: string,
): Promise<() => Promise<string>> {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    return () => page.evaluate(() => navigator.clipboard.readText());
  }
  await page.addInitScript(() => {
    let copied = "";
    Object.defineProperty(window, "copiedText", { get: () => copied });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          copied = text;
        },
      },
    });
  });
  return () => page.evaluate(() => (window as unknown as { copiedText: string }).copiedText);
}
