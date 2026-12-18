import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const URLS = {
  vanillaJs: "http://localhost:4181/",
  react: "http://localhost:4182/",
  vue: "http://localhost:4183/",
  nextJs: "http://localhost:4184/",
  governmentPortal: "http://localhost:4185/",
} as const;

/**
 * Collects console errors (Content-Security-Policy violations are reported there), uncaught
 * exceptions and requests to other origins. A test ends with `expect(problems).toEqual([])`.
 */
export function watchPage(page: Page, url: string): string[] {
  const problems: string[] = [];
  const origin = new URL(url).origin;
  page.on("console", (message) => {
    // Failed requests are reported below, with their address.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    // Browsers ask for /favicon.ico on their own; the examples don't have one.
    if (response.status() >= 400 && new URL(response.url()).pathname !== "/favicon.ico") {
      problems.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("request", (request) => {
    const requested = new URL(request.url());
    if (requested.protocol.startsWith("http") && requested.origin !== origin) {
      problems.push(`third-party request: ${request.url()}`);
    }
  });
  return problems;
}

/** The production build's Content-Security-Policy, from its meta element. */
export async function contentSecurityPolicy(page: Page): Promise<string | null> {
  return page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
}

/** No WCAG 2.2 A or AA violations that axe can detect. */
export async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

/**
 * The self-hosted Noto Sans Ethiopic variable font has loaded. Its Ethiopic subset loads only
 * once the page shows Ethiopic text in it.
 */
export async function expectEthiopicFont(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.fonts].filter(
            (face) =>
              face.family.replaceAll('"', "") === "Noto Sans Ethiopic Variable" &&
              face.status === "loaded" &&
              face.unicodeRange.toUpperCase().includes("U+1200"),
          ).length,
      ),
    )
    .toBeGreaterThan(0);
}
