/** Each part of the kit alone, in a game with no key, no sound, no camera and no renderer. */
import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

type Place = [x: number, y: number];
type Scene = "Demo" | "Level" | "Movement" | "Patrol" | "Score";
declare global {
  interface Window {
    paths?: Record<string, Place[]>;
    points?: number;
    scene?: Scene;
    go?(scene: Scene): void;
    pause?(on: boolean): void;
  }
}

const frames = async (page: Page, count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) await page.clock.runFor(16);
};
/** Opens the game at this scene, with its time stopped. */
async function open(page: Page, scene: Scene): Promise<string[]> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  const started = (name: Scene) =>
    expect
      .poll(
        async () => {
          await frames(page, 1);
          return page.evaluate(() => window.scene);
        },
        { intervals: [20] },
      )
      .toBe(name);
  await started("Demo");
  if (scene !== "Demo") {
    await page.evaluate((name) => window.go?.(name), scene);
    await started(scene);
  }
  return problems;
}
/** The first steps of an actor. */
async function steps(page: Page, name: string, count: number): Promise<Place[]> {
  const read = () => page.evaluate((actor) => window.paths?.[actor] ?? [], name);
  for (let i = 0; i < count + 60 && (await read()).length < count; i += 20) await frames(page, 20);
  const path = (await read()).slice(0, count);
  expect(path.length).toBe(count);
  return path;
}
/** Runs 2 seconds at 120 units per second, jumps while it runs, and is on the floor again. */
function ran(path: readonly Place[]): void {
  const last = path.at(-1) ?? [0, 0];
  expect(last[0]).toBeGreaterThan(200);
  expect(last[0]).toBeLessThan(260);
  const top = Math.min(...path.map(([, y]) => y));
  expect(top).toBeLessThan(230);
  expect(last[1]).toBeCloseTo(280, 0);
}

test("the game has no key, no sound, no camera and no renderer on its disk", () => {
  const store = path.join(process.env["E2E_GAMES"] ?? "", "alone/node_modules/.pnpm");
  const packages = readdirSync(store).map((name) => name.replace(/^@/, "").split("@")[0] ?? "");
  expect(packages).toContain("gwenjs+platformer-2d");
  // `@gwenjs/app` brings `renderer-core` and `camera-core`: contracts, that draw and move nothing.
  const parts = /^(howler|three)$|^gwenjs\+(assets|audio|camera\dd|input|sprite|renderer-(?!core))/;
  expect(packages.filter((name) => parts.test(name))).toEqual([]);
});

test("a tape plays the game, twice the same way", async ({ page, context }) => {
  const problems = await open(page, "Demo");
  const path = await steps(page, "hero", 200);
  ran(path);
  const again = await context.newPage();
  const more = await open(again, "Demo");
  expect(await steps(again, "hero", 200)).toEqual(path);
  expect([...problems, ...more]).toEqual([]);
});

test("a tape waits while the game is paused", async ({ page }) => {
  const problems = await open(page, "Demo");
  // The jump of the tape is at step 60, for 15 steps: all of it would be in this pause.
  await steps(page, "hero", 40);
  const last = () => page.evaluate(() => window.paths?.["hero"]?.at(-1));
  await page.evaluate(() => window.pause?.(true));
  await frames(page, 2);
  const start = await last();
  await frames(page, 43);
  // It runs since step 30: without a pause, it would be far from there.
  expect(await last()).toEqual(start);
  await page.evaluate(() => window.pause?.(false));
  ran(await steps(page, "hero", 250));
  expect(problems).toEqual([]);
});

test("the movement alone: a hero on a floor of the game", async ({ page }) => {
  const problems = await open(page, "Movement");
  ran(await steps(page, "hero", 200));
  expect(problems).toEqual([]);
});

test("the patrol alone: a guard goes back and forth", async ({ page }) => {
  const problems = await open(page, "Patrol");
  const x = (await steps(page, "guard", 200)).map(([place]) => place);
  expect(Math.max(...x)).toBeCloseTo(50, 0);
  expect(Math.min(...x)).toBeCloseTo(-50, 0);
  expect(problems).toEqual([]);
});

test("the level alone: it places actors that have nothing of the kit", async ({ page }) => {
  const problems = await open(page, "Level");
  expect((await steps(page, "hero", 1))[0]).toEqual([10, 20]);
  expect((await steps(page, "wall", 1))[0]).toEqual([300, 100]);
  expect(problems).toEqual([]);
});

test("the score alone: it counts the coins of the game", async ({ page }) => {
  const problems = await open(page, "Score");
  await frames(page, 20);
  expect(await page.evaluate(() => window.points)).toBe(30);
  expect(problems).toEqual([]);
});
