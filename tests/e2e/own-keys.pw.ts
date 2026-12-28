/** A game with its own controls and no `@gwenjs/input`: real install, real build, real Chromium. */
import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

declare global {
  interface Window {
    hero?: { x: number; y: number; grounded: boolean };
    jumps?: string[];
  }
}

const frames = async (page: Page, count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) await page.clock.runFor(16);
};
const hero = (page: Page) => page.evaluate(() => window.hero);

test("the game has the kit and the physics on its disk, and no @gwenjs/input", () => {
  const store = path.join(process.env["E2E_GAMES"] ?? "", "own-keys/node_modules/.pnpm");
  const packages = readdirSync(store).map((name) => name.split("@")[1]);
  expect(packages).toContain("gwenjs+platformer-2d");
  expect(packages).toContain("gwenjs+physics2d");
  expect(packages).not.toContain("gwenjs+input");
});

test("with its own keys, the hero runs, jumps on the crate and stands on it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await frames(page, 1);
      return (await hero(page))?.grounded;
    })
    .toBe(true);
  await frames(page, 10);
  // On the floor, whose top is at 300.
  expect((await hero(page))?.y).toBeCloseTo(280, 0);

  await page.keyboard.down("KeyD");
  await frames(page, 10);
  // 120 units per second, for about ten steps.
  expect((await hero(page))?.x).toBeGreaterThan(10);
  await page.keyboard.down("KeyW");
  await frames(page, 20);
  await page.keyboard.up("KeyW");
  await frames(page, 30);
  await page.keyboard.up("KeyD");
  await frames(page, 60);

  // On the crate of 40, that stands on the floor.
  const end = await hero(page);
  expect(end?.grounded).toBe(true);
  expect(end?.y).toBeCloseTo(240, 0);
  expect(await page.evaluate(() => window.jumps)).toEqual(["ground"]);
  expect(problems).toEqual([]);
});
