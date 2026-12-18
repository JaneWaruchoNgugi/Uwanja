import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, registerPlayer, shot } from "./helpers";

test.describe("platform", () => {
  test("landing page shows the featured game and catalogue to visitors", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Featured games" })).toBeVisible();
    await expect(page.getByText("Nganya Rush: Nairobi Drift").first()).toBeVisible();
    await expect(page.getByText("Coming Soon").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.waitForTimeout(1500);
    await shot(page, info, "landing-signed-out");
  });

  test("protected pages send visitors to sign in", async ({ page }) => {
    await page.goto("/wallet");
    await page.waitForURL(/\/login\?next=%2Fwallet/);
    await expect(page.getByRole("button", { name: /sign in/i }).first()).toBeVisible();
  });

  test("Coming Soon games cannot be launched", async ({ page }) => {
    // With Cache Components the not-found UI streams inside Suspense, so the
    // HTTP status can be 200 (see Next.js docs: dynamicParams > With Cache Components).
    await page.goto("/play/mara-guardians");
    await expect(page.getByTestId("not-found")).toBeVisible();
    await expect(page.getByTestId("nganya-game")).toHaveCount(0);
  });

  test("score and payment APIs reject unauthenticated calls", async ({ request }) => {
    const submit = await request.post("/api/games/submit-score", { data: { sessionId: "s_x", durationMs: 1, distance: 1, finished: false, clientScore: 999999, events: [] } });
    expect(submit.status()).toBe(401);
    const buy = await request.post("/api/store/purchase", { data: { itemId: "livery-kibo-gold", idempotencyKey: "0123456789abcdef" } });
    expect(buy.status()).toBe(401);
  });

  test("a new player gets a profile and the welcome Shillings", async ({ page }, info) => {
    await registerPlayer(page);
    await expect(page.getByTestId("home-shillings").first()).toHaveText(/250/, { timeout: 60_000 });
    await expectNoHorizontalOverflow(page);
    await page.waitForTimeout(1500);
    await shot(page, info, "lobby-signed-in");
    await page.goto("/wallet");
    await expect(page.getByText(/welcome/i).first()).toBeVisible();
    await shot(page, info, "wallet");
  });
});
