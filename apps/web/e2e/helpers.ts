import { randomBytes } from "node:crypto";
import { expect, type Page, type TestInfo } from "@playwright/test";

export async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(`${name}.png`) });
  await info.attach(name, { path: info.outputPath(`${name}.png`), contentType: "image/png" });
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow, "page scrolls sideways").toBe(false);
}

/** Registers a fresh player through the real form (Auth emulator) and lands on the lobby. */
export async function registerPlayer(page: Page) {
  const id = `e2e${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`.slice(0, 20);
  await page.goto("/register");
  await page.fill("#username", id);
  await page.fill("#displayName", "E2E Driver");
  await page.fill("#email", `${id}@example.com`);
  // Throwaway account on the Auth emulator: a fresh random password per run, never a fixed one.
  await page.fill("#password", randomBytes(12).toString("base64url"));
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === "/", { timeout: 60_000 });
  return id;
}
