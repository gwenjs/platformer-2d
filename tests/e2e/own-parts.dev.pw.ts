/** The gravity of a level that is saved while the game runs, on the dev server of GWEN. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { mark, samePage, save, warm } from "./support/save.js";
import { box, frames } from "./support/screen.js";

const game = path.join(process.env["E2E_GAMES"] ?? "", "own-parts.dev/src");
const LEVEL = path.join(game, "level.ts");
const SCENE = path.join(game, "scenes/Level.ts");
const CRATE = "#e76f51";
let text = "";

test.beforeAll(async ({ browser }) => {
  text = readFileSync(LEVEL, "utf8");
  // The crate starts high in the air, over the hero.
  const scene = readFileSync(SCENE, "utf8");
  writeFileSync(SCENE, scene.replace("at: [900, -1]", "at: [900, -200]"));
  await warm(browser);
});

/** GWEN applies a save after a timer of the page. The test holds the clock: it lets that timer end. */
async function saveLevel(page: Page, level: string): Promise<void> {
  let applied = false;
  const read = page.waitForEvent("console", (line) => line.text().startsWith("save "));
  const saved = save(page, LEVEL, level).then(() => void (applied = true));
  await read;
  // One or two tries of 1 ms: less than a frame of the game.
  await expect.poll(async () => (await page.clock.runFor(1), applied)).toBe(true);
  await saved;
}

// Waits for the file that is put back: a late save would be one of the next test.
test.afterEach(({ page }) => saveLevel(page, text));

/** How far the crate falls, in units, in the 20 steps after the ones that start the level. */
async function fall(page: Page): Promise<number> {
  await frames(page, 3);
  const { top } = await box(page, CRATE);
  await frames(page, 20);
  return (await box(page, CRATE)).top - top;
}

test("a save of the level gives its new gravity to the crate", async ({ page }) => {
  const saved = (gravity: string) => saveLevel(page, text.replace("  gravity: 1200,\n", gravity));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => (await frames(page, 1), (await box(page, CRATE)).bottom), { intervals: [20] })
    .toBeGreaterThan(0);
  await mark(page);
  await saved("  gravity: 300,\n");
  const slow = await fall(page);
  await saved("  gravity: 1200,\n");
  const fast = await fall(page);
  await saved("");
  const config = await fall(page);
  // 300, 1200, then the 1500 of the kit, on about a third of a second.
  expect(fast / slow).toBeCloseTo(4, 0);
  expect(config / slow).toBeCloseTo(1500 / 300, 0);
  expect(await samePage(page)).toBe(true);
});
