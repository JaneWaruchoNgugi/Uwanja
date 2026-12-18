import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a dev server wired to the Firebase emulators
 * (see docs/INSTALLATION.md). Set E2E_BASE_URL to reuse a running server and
 * CHROME_PATH to use an installed Chrome instead of Playwright's download.
 * WebGL runs on SwiftShader so the 3D game works without a GPU.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const launchOptions = {
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
};

export default defineConfig({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: { baseURL, trace: "retain-on-failure", launchOptions },
  projects: [
    { name: "desktop-1920", use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 }, launchOptions } },
    { name: "laptop-1366", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 }, launchOptions } },
    { name: "tablet-768", use: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, launchOptions } },
    { name: "phone-390", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, launchOptions } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "pnpm dev", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
