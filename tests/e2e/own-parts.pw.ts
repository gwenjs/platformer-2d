/**
 * One game, twice: with its own keys, Howler and its own camera, then with `@gwenjs/input`,
 * `@gwenjs/audio` and `@gwenjs/camera2d`. The same tests play both, and see only the screen and the
 * sounds: each part of the kit can be replaced.
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { box, frames, near } from "./support/screen.js";
import { warm } from "./support/save.js";
import { GRAVITY, scripts } from "./support/scripts.js";

declare global {
  interface Window {
    /** How long each sound that started is, in tenths of a second: 1 for the jump, 2 for the coin. */
    sounds?: number[];
  }
}
const HERO = "#2a9d8f";
const CRATE = "#e76f51";
const TITLE = "#6a4c93";
const PLUGINS = ["gwenjs+assets", "gwenjs+audio", "gwenjs+camera2d", "gwenjs+input"];

const sounds = (page: Page) => page.evaluate(() => window.sounds);
/** The hero and the crate stand on the floor. */
async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => {
    const heard: number[] = (window.sounds = []);
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...at) {
      // Howler plays one empty sample at the first key, to wake the browser up.
      if (this.buffer !== null && this.buffer.length > 100)
        heard.push(Math.round(this.buffer.duration * 10));
      start.apply(this, at);
    };
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(
      async () => {
        await frames(page, 1);
        return (await box(page, HERO)).bottom;
      },
      { intervals: [20] },
    )
    .toBeGreaterThan(0);
  await frames(page, 20);
  near((await box(page, HERO)).bottom, (await box(page, CRATE)).bottom);
  return problems;
}

test.beforeAll(async ({ browser }, { project }) => {
  if (project.name.endsWith(".dev")) await warm(browser);
});

test("the game has on its disk the packages that it chose", () => {
  const { project } = test.info();
  const store = path.join(process.env["E2E_GAMES"] ?? "", project.name, "node_modules/.pnpm");
  const packages = readdirSync(store).map((name) => name.split("@")[1]);
  expect(packages).toContain("gwenjs+platformer-2d");
  const plugins = project.name.includes(".plugins");
  expect(PLUGINS.filter((name) => packages.includes(name))).toEqual(plugins ? PLUGINS : []);
  expect(readdirSync(path.join(store, "..")).includes("howler")).toBe(!plugins);
});

// The other side is in cave.pw.ts.
test("the game carries the gravity of its level, for its crate", () => {
  expect(scripts()).toMatch(GRAVITY);
});

test("the hero runs, jumps on the crate and stands on it", async ({ page }) => {
  const problems = await open(page);
  const gap = async () => (await box(page, HERO)).x - (await box(page, CRATE)).x;
  const start = await gap();
  await page.keyboard.down("KeyA");
  await frames(page, 15);
  // 120 units per second.
  expect(await gap()).toBeLessThan(start - 15);
  await page.keyboard.down("KeyW");
  await frames(page, 20);
  await page.keyboard.up("KeyW");
  await frames(page, 15);
  await page.keyboard.up("KeyA");
  await frames(page, 60);
  near((await box(page, HERO)).bottom, (await box(page, CRATE)).top);
  expect(problems).toEqual([]);
});

test("a jump plays its sound, and the coin plays another one", async ({ page }) => {
  const problems = await open(page);
  expect(await sounds(page)).toEqual([]);
  await page.keyboard.down("KeyW");
  await frames(page, 2);
  await page.keyboard.up("KeyW");
  await expect.poll(() => sounds(page)).toEqual([1]);
  await frames(page, 60);
  await page.keyboard.down("KeyD");
  await frames(page, 60);
  await page.keyboard.up("KeyD");
  await expect.poll(() => sounds(page)).toEqual([1, 2]);
  expect(problems).toEqual([]);
});

test("the hero runs right, and the view follows", async ({ page }) => {
  const problems = await open(page);
  const crate = await box(page, CRATE);
  await page.keyboard.down("KeyD");
  await frames(page, 120);
  await page.keyboard.up("KeyD");
  await frames(page, 20);
  const hero = await box(page, HERO);
  expect(Math.abs(hero.x - hero.middle)).toBeLessThan(20);
  // Two seconds at 120 units per second.
  expect((await box(page, CRATE)).x).toBeLessThan(crate.x - 200);
  expect(problems).toEqual([]);
});

test("the view does not stay with the hero in the next scene", async ({ page }) => {
  const problems = await open(page);
  await page.keyboard.press("Escape");
  await expect
    .poll(
      async () => {
        await frames(page, 1);
        return (await box(page, HERO)).bottom;
      },
      { intervals: [20] },
    )
    .toBe(0);
  await frames(page, 5);
  // The title is at 100, and the hero was at 1000: far out of its screen.
  expect((await box(page, TITLE)).bottom).toBeGreaterThan(0);
  expect(problems).toEqual([]);
});
