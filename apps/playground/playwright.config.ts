import { defineConfig, devices } from "@playwright/test";

// Runs against the production build (`vite preview`), so the Content Security Policy applies.
// Locally Chromium tests use the installed Google Chrome; CI installs Playwright's Chromium.
// Firefox and WebKit are Playwright's builds (`playwright install firefox webkit`).
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
  },
  // SRS §7.3: Chrome, Firefox and Safari (WebKit). Run one engine with --project=firefox.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], ...(process.env.CI ? {} : { channel: "chrome" }) },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "pnpm run build && pnpm run preview",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
