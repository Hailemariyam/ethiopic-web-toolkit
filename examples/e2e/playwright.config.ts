import { defineConfig, devices } from "@playwright/test";

// Each example is built and served the way it would be deployed: `vite preview` for the Vite
// examples, so their Content-Security-Policy applies, and `next start` for Next.js. Build them
// first (`pnpm turbo run build --filter "./examples/*"`), as CI does.
const EXAMPLES = [
  { name: "vanilla-js", port: 4181, command: "preview" },
  { name: "react", port: 4182, command: "preview" },
  { name: "vue", port: 4183, command: "preview" },
  { name: "next-js", port: 4184, command: "start" },
  { name: "government-portal", port: 4185, command: "preview" },
] as const;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { trace: "retain-on-failure" },
  // Locally Chromium tests use the installed Google Chrome; CI installs Playwright's Chromium.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], ...(process.env.CI ? {} : { channel: "chrome" }) },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: EXAMPLES.map(({ name, port, command }) => ({
    command: `pnpm --filter @ethiopic/example-${name} run ${command}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { NEXT_TELEMETRY_DISABLED: "1" },
  })),
});
