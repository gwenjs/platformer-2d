/** The options of `platformer()` in a built game: `fixtures/leave/gwen.tuned.config.ts`. */
import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { box, frames } from "./support/screen.js";

const HERO = "#2a9d8f";
const feet = async (page: Page) => (await box(page, HERO)).bottom;

/** How high the hero goes while the player holds a key, for a number of frames. */
async function rise(page: Page, key: string, count: number): Promise<number> {
  const from = await feet(page);
  let top = from;
  await page.keyboard.down(key);
  for (let i = 0; i < count; i += 3) {
    await frames(page, 3);
    top = Math.min(top, await feet(page));
  }
  await page.keyboard.up(key);
  return from - top;
}

// The game is built and served: `platformer()` did not look for the package that its line turns off.
test("@gwenjs/camera2d is not on the disk of this game", () => {
  const { name } = test.info().project;
  const packages = path.join(process.env["E2E_GAMES"] ?? "", name, "node_modules/@gwenjs");
  expect(existsSync(path.join(packages, "platformer-2d"))).toBe(true);
  expect(existsSync(path.join(packages, "camera2d"))).toBe(false);
});

test("the hero jumps with the key of the config, three times as high as in the kit", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => (await frames(page, 1), await feet(page)), { intervals: [20] })
    .toBeGreaterThan(0);
  await frames(page, 20);
  // The two jump keys of the kit do nothing: the config has its own.
  expect.soft(await rise(page, "Space", 30)).toBe(0);
  expect.soft(await rise(page, "ArrowUp", 30)).toBe(0);
  // The speed of the jump is 600: 360 high with a gravity of 500, and 120 with the 1500 of the kit.
  // The hero is at the top after 72 steps, about 75 frames.
  const height = await rise(page, "KeyW", 90);
  expect(height).toBeGreaterThan(345);
  expect(height).toBeLessThan(370);
  expect(problems).toEqual([]);
});
