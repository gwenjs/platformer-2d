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

/** Opens the game with its clock stopped, once the level is there. The errors of the page. */
async function open(page: Page): Promise<string[]> {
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
  return problems;
}

/** The colour of the screen at some places of the world, as `#rrggbb`. */
async function colors(page: Page, places: readonly (readonly [x: number, y: number])[]) {
  const { camera } = await now(page);
  const picture = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ picture, places, camera }) => {
      const blob = await (await fetch(`data:image/png;base64,${picture}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      if (context === null) throw new Error("no 2d context");
      context.drawImage(bitmap, 0, 0);
      return places.map(([x, y]) => {
        const left = Math.round(x - camera.x + bitmap.width / 2);
        const top = Math.round(y - camera.y + bitmap.height / 2);
        const [red = 0, green = 0, blue = 0] = context.getImageData(left, top, 1, 1).data;
        return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
      });
    },
    { picture, places, camera },
  );
}

test("with no picture, each ready actor is a box of its size", async ({ page }) => {
  await page.setViewportSize({ width: 1900, height: 600 });
  const problems = await open(page);
  const { hero } = await now(page);
  // The left of the first coin is free. The second one touches it.
  const boxes = {
    hero: [hero.x, hero.y, 20, 40, "#2a9d8f"],
    coin: [40, 270, 30, 30, "#ffd166"],
    block: [250, 320, 700, 40, "#5c4033"],
    enemy: [320, 280, 40, 40, "#c1121f"],
    platform: [750, 310, 300, 20, "#e76f51"],
  } as const;
  for (const [name, [x, y, w, h, color]] of Object.entries(boxes)) {
    // The middle, then 3 units inside and outside of its left side and of its top.
    const seen = await colors(page, [
      [x, y],
      [x - w / 2 + 3, y],
      [x, y - h / 2 + 3],
      [x - w / 2 - 3, y],
      [x, y - h / 2 - 3],
    ]);
    const inside = seen.slice(0, 3);
    expect([name, ...inside]).toEqual([name, color, color, color]);
    expect([name, ...seen.slice(3).filter((other) => other === color)]).toEqual([name]);
  }
  // A coin is round: its corner is not drawn.
  expect(await colors(page, [[40 - 13, 270 - 13]])).toEqual(["#ffffff"]);
  expect(problems).toEqual([]);
});

test("a level of 20 lines plays, and a camera follows its hero", async ({ page }) => {
  const file = path.join(import.meta.dirname, "../../fixtures/cave/src/levels/cave.ts");
  expect(readFileSync(file, "utf8").trimEnd().split("\n").length).toBeLessThanOrEqual(20);
  const problems = await open(page);
  const score = page.locator('[data-gwen-hud="score"]');
  await expect(score).toHaveText("SCORE 0");
  const place = await score.boundingBox();
  expect(place?.x).toBeLessThan(30);
  expect(place?.y).toBeLessThan(30);

  // The coins, then a jump on the enemy, 220 units farther.
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x > 97);
  expect((await now(page)).heard).toEqual(["coin", "coin"]);
  await expect(score).toHaveText("SCORE 2");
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
