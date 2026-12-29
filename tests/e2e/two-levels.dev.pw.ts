/** The levels of a world that are saved while the game runs, on the dev server of GWEN. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { oneCopy } from "./support/copies.js";
import { expect, test } from "@playwright/test";
import { mark, samePage, save, serve, warm, write } from "./support/save.js";
import { open, toForest, until } from "./support/two-levels.js";

const src = path.join(process.env["E2E_GAMES"] ?? "", "two-levels.dev/src");
const files = ["levels/cave.ts", "levels/forest.ts", "world.ts"].map((file) => {
  const at = path.join(src, file);
  return { at, text: readFileSync(at, "utf8") };
});
const [CAVE, FOREST, WORLD] = files;
if (!CAVE || !FOREST || !WORLD) throw new Error("no files");
/** One more body, far from the hero: the blocks with no name share one. */
const more = (text: string) =>
  text.replace("blocks: [", 'blocks: [{ name: "far", at: [900, 0], w: 40, h: 40 }, ');

test.beforeAll(({ browser }) => warm(browser));
// Waits for each file that is put back: a late save would be one of the next test.
test.afterEach(async ({ page }) => {
  for (const { at, text } of files)
    if (!readFileSync(at, "utf8").startsWith(text)) await save(page, at, text);
});

test("a save of a level keeps the hero in the level where the door led it", async ({ page }) => {
  await open(page);
  await mark(page);
  await toForest(page);
  await page.keyboard.down("ArrowRight");
  await until(page, ({ x }) => x > 400);
  await page.keyboard.up("ArrowRight");
  await page.clock.runFor(500);
  const { x, camera } = await until(page, ({ bodies }) => bodies === 2);
  // The view follows the hero, as in the built game.
  expect(camera).toBeCloseTo(x, 0);
  // The level on the screen, then the other one, then the world.
  for (const { at, text } of [FOREST, CAVE, WORLD]) {
    // The game writes it again once the new scene runs.
    await page.evaluate(() => void delete window.seen);
    await save(page, at, at === WORLD.at ? text.replace("[200, 270]", "[250, 270]") : more(text));
    // The coin that the hero took here is back.
    const after = await until(page, ({ bodies }) => bodies === 4);
    expect(after).toMatchObject({ level: "forest", x });
    expect(after.y).toBeCloseTo(480, 0);
  }
  expect(await samePage(page)).toBe(true);
});

test("after a save of each file, the door leads to its place as they say it", async ({ page }) => {
  await open(page);
  await until(page, ({ bodies }) => bodies === 4);
  await save(page, CAVE.at, more(CAVE.text));
  expect(await until(page, ({ bodies }) => bodies === 5)).toMatchObject({ level: "cave", x: 0 });
  await save(page, FOREST.at, FOREST.text.replace("gate: [300, 480]", "gate: [350, 480]"));
  await save(page, WORLD.at, WORLD.text.replace("[200, 270]", "[250, 270]"));
  const forest = await toForest(page, 250);
  expect(forest.x).toBe(350);
  expect(forest.y).toBeCloseTo(480, 0);
});

test("a save puts the level back as the hero found it: no coin counts twice", async ({ page }) => {
  await open(page);
  expect((await toForest(page)).points).toBe(1);
  await page.keyboard.down("ArrowRight");
  expect((await until(page, ({ x }) => x > 420)).points).toBe(2);
  await page.keyboard.up("ArrowRight");
  await save(page, FOREST.at, more(FOREST.text));
  // The coin of the forest is back. The one of the cave is not, and it still counts.
  expect((await until(page, ({ bodies }) => bodies === 4)).points).toBe(1);
  await page.keyboard.down("ArrowLeft");
  expect((await until(page, ({ x }) => x < 300)).points).toBe(2);
  await page.keyboard.up("ArrowLeft");
});

test("a save has the points of the start at once: in `onEnter`, and under a pause", async ({
  page,
}) => {
  await open(page);
  expect((await toForest(page)).points).toBe(1);
  await page.keyboard.down("ArrowRight");
  expect((await until(page, ({ x }) => x > 420)).points).toBe(2);
  await page.keyboard.up("ArrowRight");
  await save(page, FOREST.at, more(FOREST.text));
  expect((await until(page, ({ bodies }) => bodies === 4)).entered).toBe(1);

  await page.keyboard.down("ArrowLeft");
  expect((await until(page, ({ x }) => x < 300)).points).toBe(2);
  await page.keyboard.up("ArrowLeft");
  await page.evaluate(() => void window.game?.pause());
  await page.clock.runFor(160);
  await save(page, FOREST.at, FOREST.text);
  // The level does not run, and the player may leave it for a menu.
  await page.clock.runFor(160);
  expect(await page.evaluate(() => window.game?.points())).toBe(1);
});

test("a wrong world shows its message on the page, and the game goes on after the fix", async ({
  page,
}) => {
  const wrong = WORLD.text.replace('to: "forest"', 'to: "forst"');
  const message = page.getByRole("alert");
  const said =
    'The world cannot start:\n- world.doors.0.to is "forst". Did you mean forest?\n\nIf this message stays after the fix, load the page again.';
  // The first page of a game: there is no engine to say it, and Vite does not load it again.
  await serve(page, WORLD.at, "/src/world.ts", wrong);
  await page.goto("/");
  await expect(message).toHaveText(said);

  await serve(page, WORLD.at, "/src/world.ts", WORLD.text);
  await open(page);
  await expect(message).toHaveCount(0);
  await mark(page);
  // When the first save of a page has a mistake, Vite loads the page again at the next good one.
  await save(page, WORLD.at, WORLD.text);
  await write(WORLD.at, wrong);
  await expect(message).toHaveText(said);
  await save(page, WORLD.at, WORLD.text);
  await expect(message).toHaveCount(0);
  expect((await toForest(page)).x).toBe(300);
  expect(await samePage(page)).toBe(true);
});

test("PROBE one copy of camera-core", async ({ page }, { project }) => {
  test.skip(!project.name.endsWith(".dev"));
  await oneCopy(page, project.name);
});
