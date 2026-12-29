/** A level that is saved in LDtk while the game runs, on the dev server of GWEN, in real Chromium. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { oneCopy } from "./support/copies.js";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { mark, samePage, warm, write } from "./support/save.js";

const WORLD = path.join(process.env["E2E_GAMES"] ?? "", "ldtk.dev/src/levels/world.ldtk");
const DRAWN = readFileSync(WORLD, "utf8");

/** The project, once the author put the enemy of the lowest floor at the far left of the level. */
function moved(): string {
  const project = JSON.parse(DRAWN);
  const { entityInstances } = project.levels[0].layerInstances[0];
  const enemy = entityInstances.find(({ px }: { px: number[] }) => px[0] === 264);
  [enemy.px, enemy.__grid] = [
    [40, 288],
    [2, 17],
  ];
  return JSON.stringify(project, null, "\t");
}
const save = (text: string) => write(WORLD, text);
/** One frame, then what the game shows. */
async function frame(page: Page) {
  await page.clock.runFor(16);
  return page.evaluate(() => window.drawn);
}
const leftmost = async (page: Page) => (await frame(page))?.enemies[0] ?? Infinity;

/** Opens the game, and stops its time in the first level. */
async function open(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect.poll(async () => (await frame(page))?.level, { intervals: [20] }).toBe("Cave");
  await mark(page);
}
/** The hero ran a little to the right, and took the coin. */
async function run(page: Page): Promise<number> {
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await frame(page))?.coins, { intervals: [0] }).toBe(1);
  await page.keyboard.up("ArrowRight");
  await frame(page);
  return (await frame(page))?.hero[0] ?? 0;
}

test.beforeAll(({ browser }) => warm(browser));
test.afterEach(() => save(DRAWN));

test("an enemy that is moved and saved moves in the running game, and the hero stays", async ({
  page,
}) => {
  await open(page);
  const at = await run(page);
  expect(at).toBeGreaterThan(380);
  // The view follows the hero, as in the built game.
  expect((await frame(page))?.camera).toBeCloseTo(at, 0);
  // Twice what LDtk shows: the enemies walk between 528 and 1456.
  expect(await leftmost(page)).toBeGreaterThan(520);
  await save(moved());
  await expect.poll(() => leftmost(page), { intervals: [20] }).toBeLessThan(500);
  expect((await frame(page))?.hero[0]).toBeCloseTo(at, 0);
  expect(await samePage(page)).toBe(true);
});

test("a broken save says why and the game goes on, then the next good one plays", async ({
  page,
}) => {
  await open(page);
  const at = await run(page);
  // The first save of this page is a mistake.
  await save(DRAWN.slice(0, 9000));
  const overlay = page.locator("vite-error-overlay");
  await expect(overlay).toContainText("src/levels/world.ldtk is not a file of LDtk");
  const before = await leftmost(page);
  await expect.poll(() => leftmost(page), { intervals: [20] }).not.toBe(before);
  await save(moved());
  await expect.poll(() => leftmost(page), { intervals: [20] }).toBeLessThan(500);
  await expect(overlay).toHaveCount(0);
  expect((await frame(page))?.hero[0]).toBeCloseTo(at, 0);
  expect(await samePage(page)).toBe(true);
});

test("PROBE one copy of camera-core", async ({ page }, { project }) => {
  test.skip(!project.name.endsWith(".dev"));
  await oneCopy(page, project.name);
});
