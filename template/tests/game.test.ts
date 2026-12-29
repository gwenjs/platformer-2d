import { expect, test } from "@playwright/test";

test("the hero runs, and takes a coin", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-gwen-hud="keys"]')).toContainText("Space: jump");
  const score = page.locator('[data-gwen-hud="score"]');
  await expect(score).toHaveText("SCORE 0");

  await page.keyboard.down("ArrowRight");
  await expect(score).toHaveText("SCORE 1");
});
