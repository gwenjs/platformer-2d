/** A level of 20 lines with the ready actors, the keys of the kit and a camera, in real Chromium. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface Cave {
  readonly hero: { readonly x: number; readonly y: number };
  readonly camera: { readonly x: number; readonly y: number };
  /** The events of the kit, in their order. */
  readonly heard: readonly string[];
}
declare global {
  interface Window {
    cave?: Cave;
  }
}

const now = async (page: Page) => {
  const state = await page.evaluate(() => window.cave);
  if (state === undefined) throw new Error("the level did not start");
  return state;
};
/** Runs the game frame by frame until `there`, and gives each frame. */
async function until(page: Page, there: (state: Cave) => boolean): Promise<Cave[]> {
  const seen: Cave[] = [];
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(16);
    const state = await now(page);
    seen.push(state);
    if (there(state)) return seen;
  }
  throw new Error(`not in 300 frames: ${JSON.stringify(seen.at(-1))}`);
}
const standing = ({ hero }: Cave) => Math.abs(hero.y - 280) < 1;

test("a level of 20 lines plays, and a camera follows its hero", async ({ page }) => {
  const file = path.join(import.meta.dirname, "../../fixtures/cave/src/levels/cave.ts");
  expect(readFileSync(file, "utf8").trimEnd().split("\n").length).toBeLessThanOrEqual(20);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.evaluate(() => window.cave !== undefined);
    })
    .toBe(true);

  // The coins, then a jump on the enemy, 220 units farther.
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x > 97);
  expect((await now(page)).heard).toEqual(["coin", "coin"]);
  await page.keyboard.down("Space");
  const jump = await until(page, ({ heard }) => heard.length > 2);
  await page.keyboard.up("Space");
  expect(jump.at(-1)?.heard).toEqual(["coin", "coin", "stomp"]);
  // The camera is on the hero from left to right. The top of the level, a coin at 270, holds it.
  for (const { hero, camera } of jump) expect(Math.abs(camera.x - hero.x)).toBeLessThan(10);
  expect(Math.min(...jump.map(({ hero }) => hero.y))).toBeLessThan(180);
  expect(Math.min(...jump.map(({ camera }) => camera.y))).toBe(270);

  // The platform: it carries a hero that holds no key.
  await until(page, (state) => standing(state) && state.hero.x > 540);
  await page.keyboard.down("Space");
  await until(page, ({ hero }) => hero.y < 200);
  await until(page, standing);
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  const from = (await until(page, ({ hero }) => hero.x > 0))[0]?.hero.x ?? 0;
  const carried = await until(page, ({ hero }) => Math.abs(hero.x - from) > 30);
  expect(carried.every(standing)).toBe(true);
  expect(carried.length).toBeGreaterThan(30);

  // The end of the level, on its last block.
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x > 860);
  await page.keyboard.down("Space");
  await until(page, ({ hero }) => hero.y < 200);
  const end = (await until(page, standing)).at(-1);
  expect(end?.hero.x).toBeGreaterThan(1000);
  expect(end?.heard).toEqual(["coin", "coin", "stomp"]);
  expect(problems).toEqual([]);
});
