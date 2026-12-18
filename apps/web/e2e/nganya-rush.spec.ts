import { expect, test } from "@playwright/test";
import { registerPlayer, shot } from "./helpers";

test.describe("Nganya Rush", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("uwanja.quality", "low"));
  });

  test("starts a server session, drives, pauses and ends with a verified score", async ({ page, isMobile }, info) => {
    await registerPlayer(page);
    await page.goto("/play/nganya-rush");
    await expect(page.getByTestId("start-race")).toBeVisible({ timeout: 90_000 });
    await shot(page, info, "game-start");
    await page.getByTestId("start-race").click();
    await expect(page.getByTestId("nganya-hud")).toBeVisible();
    await page.waitForTimeout(3500); // countdown

    if (isMobile) {
      await expect(page.getByTestId("touch-controls")).toBeVisible();
      const gas = await page.getByRole("button", { name: "Accelerate" }).boundingBox();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: gas!.x + 30, y: gas!.y + 30, id: 1 }] });
      await page.waitForTimeout(6000);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.keyboard.down("ArrowUp");
      await page.waitForTimeout(6000);
      await page.keyboard.up("ArrowUp");
    }
    const speed = Number(await page.getByTestId("hud-speed").textContent());
    const distance = Number((await page.getByTestId("hud-score").textContent())?.replace(/\D/g, ""));
    expect(distance).toBeGreaterThan(0);
    expect(speed).toBeGreaterThanOrEqual(0);
    await shot(page, info, "game-driving");

    await page.getByTestId("hud-pause").click();
    await expect(page.getByTestId("pause-menu")).toBeVisible();
    await shot(page, info, "game-paused");
    await page.getByRole("button", { name: "End run and submit score" }).click();
    await expect(page.getByTestId("verified-score")).toBeVisible({ timeout: 60_000 });
    await shot(page, info, "game-results");
  });
});
