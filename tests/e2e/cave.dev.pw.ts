/** A level that is saved while the game runs, on the dev server of GWEN, in real Chromium. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { now, open, until } from "./support/cave.js";
import type { Cave } from "./support/cave.js";
import { mark, messages, said, samePage, save, warm, write } from "./support/save.js";

const levels = path.join(process.env["E2E_GAMES"] ?? "", "cave.dev/src/levels");
const CAVE = path.join(levels, "cave.ts");
const ATTIC = path.join(levels, "attic.ts");
const SAVED_ATTIC = readFileSync(ATTIC, "utf8");

type Box = readonly [x: number, y: number, w: number, h: number];
/** A long floor, one crate and one coin. The hero starts at 0. */
const level = ([x, y, w, h]: Box, more: object = {}) => ({
  hero: { at: [0, 280] },
  blocks: [
    { at: [0, 320], w: 4000, h: 40 },
    { at: [x, y], w, h },
  ],
  platforms: [],
  enemies: [],
  coins: [[100, 280]],
  ...more,
});
/** Far from the hero, high in the air. */
const CRATE: Box = [300, 0, 40, 40];
const MOVED: Box = [400, 0, 40, 40];
const script = (data: object) => `export const cave = ${JSON.stringify(data)};\n`;

const there = (page: Page, group: "ground" | "hero", x: number, y: number) =>
  page.evaluate((at) => window.caveTools?.there(...at), [group, x, y] as const);
const reloaded = ({ heard }: Cave) => heard.includes("reload");
const steps = (page: Page) => page.evaluate(() => window.caveSteps ?? 0);
/**
 * Runs the game to its next step. It makes 60 steps a second, so one frame of 16 ms in 25 only
 * draws, and a scene says nothing before its first step.
 */
async function step(page: Page): Promise<Cave> {
  const before = await steps(page);
  for (let frames = 0; frames < 2; frames += 1) {
    await page.clock.runFor(16);
    if ((await steps(page)) !== before) return now(page);
  }
  throw new Error("the game made no step in two frames");
}

/** The hero ran to 600 on the level of this file, and took its coin. */
async function runTo600(page: Page): Promise<Cave> {
  await open(page);
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x >= 600);
  await page.keyboard.up("ArrowRight");
  await step(page);
  const state = await step(page);
  expect(state).toMatchObject({ heard: ["coin"], points: 1 });
  expect(state.hero.x).toBeLessThan(620);
  // The view follows the hero, as in the built game.
  expect(Math.abs(state.camera.x - state.hero.x)).toBeLessThan(10);
  await mark(page);
  return state;
}
test.beforeAll(async ({ browser }) => {
  writeFileSync(CAVE, script(level(CRATE)));
  await warm(browser);
});

// Waits for each file that is put back: a late save would be one of the next test.
test.afterEach(async ({ page }) => {
  if (!readFileSync(CAVE, "utf8").startsWith(script(level(CRATE))))
    await save(page, CAVE, script(level(CRATE)));
  if (!readFileSync(ATTIC, "utf8").startsWith(SAVED_ATTIC))
    await save(page, ATTIC, SAVED_ATTIC, "Attic");
});

test("a save moves a block, and the hero is still at 600", async ({ page }) => {
  const { hero } = await runTo600(page);
  await save(page, CAVE, script(level(MOVED)));
  expect(await step(page)).toMatchObject({ hero, heard: ["reload"] });
  await step(page);
  expect([await there(page, "ground", 300, 0), await there(page, "ground", 400, 0)]).toEqual([
    false,
    true,
  ]);
  expect(await samePage(page)).toBe(true);
});

test("a save that makes the level deeper moves the bottom of the view", async ({ page }) => {
  // The screen is 720 high, and the view rests on the bottom of the level: 340, then 440.
  expect((await runTo600(page)).camera.y).toBe(340 - 360);
  await save(page, CAVE, script(level(CRATE, { blocks: [{ at: [0, 370], w: 4000, h: 140 }] })));
  expect((await step(page)).camera.y).toBe(440 - 360);
});

test("a camera with the bounds of its level has a ceiling", async ({ page }) => {
  await open(page);
  // The attic goes from its hero, at 80, to 1140: it is higher than the screen, which is 720 high.
  await save(
    page,
    ATTIC,
    SAVED_ATTIC.replace("[0, 120], w: 1000, h: 40", "[0, 620], w: 1000, h: 1040"),
    "Attic",
  );
  await page.evaluate(() => window.caveTools?.go("Attic"));
  await until(page, ({ hero }) => hero.y < 200);
  await until(page, ({ hero }) => Math.abs(hero.y - 80) < 1);
  await page.keyboard.down("Space");
  const jump = await until(page, ({ hero }) => hero.y < 0);
  await page.keyboard.up("Space");
  // The view stays at the top of the level. With no ceiling, it would be on the hero.
  expect(new Set(jump.map(({ camera }) => camera.y))).toEqual(new Set([80 + 360]));
});

test("a save in the middle of a jump does not cut it", async ({ page }) => {
  await runTo600(page);
  /** How high the hero goes from its floor, with what happens on the way up. */
  const jump = async (onTheWay: () => Promise<void>) => {
    await page.keyboard.down("Space");
    await until(page, ({ hero }) => hero.y < 230);
    await onTheWay();
    const frames = await until(page, ({ hero }) => hero.y > 230);
    await page.keyboard.up("Space");
    await until(page, ({ hero }) => hero.y > 279);
    await step(page);
    return Math.min(...frames.map(({ hero }) => hero.y));
  };
  const top = await jump(async () => undefined);
  expect(top).toBeLessThan(170);
  const cut = await jump(() => save(page, CAVE, script(level(MOVED))));
  expect(reloaded(await now(page))).toBe(true);
  // A save costs one frame of the way at most: 8 at this speed. A hero with no speed would lose 60.
  expect(Math.abs(cut - top)).toBeLessThan(9);
});

test("a save puts the coins back and the score to 0: no coin counts twice", async ({ page }) => {
  await runTo600(page);
  await save(
    page,
    CAVE,
    script(
      level(CRATE, {
        coins: [
          [100, 280],
          [800, 280],
        ],
      }),
    ),
  );
  expect((await step(page)).points).toBe(0);
  await page.keyboard.down("ArrowRight");
  expect((await until(page, ({ hero }) => hero.x > 850)).at(-1)?.points).toBe(1);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowLeft");
  expect((await until(page, ({ hero }) => hero.x < 50)).at(-1)?.points).toBe(2);
});

test("a hero that is hurt after a save goes back to the start of its level", async ({ page }) => {
  await runTo600(page);
  const enemies = [{ at: [700, 280], from: 690, to: 710, speed: 20 }];
  await save(page, CAVE, script(level(CRATE, { enemies })));
  await page.keyboard.down("ArrowRight");
  const way = await until(page, ({ heard }) => heard.includes("hurt"));
  await page.keyboard.up("ArrowRight");
  expect(way[0]?.hero.x).toBeGreaterThan(590);
  await page.clock.runFor(32);
  expect(Math.abs((await now(page)).hero.x)).toBeLessThan(15);
});

test("a block saved on the hero sends it to the nearest free place, and says so", async ({
  page,
}) => {
  const { hero } = await runTo600(page);
  const lines = said(page);
  // From 30 under its feet to 30 above them: the way out is up.
  await save(page, CAVE, script(level([hero.x, 300, 200, 60])));
  const state = await until(page, reloaded);
  expect(state.at(-1)?.hero.x).toBeCloseTo(hero.x, 0);
  expect(state.at(-1)?.hero.y).toBeCloseTo(250, 0);
  expect(lines.join("\n")).toContain("The save put the hero inside level.blocks.1.");
  // It is free there: it stands, and it runs.
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero: { x } }) => x > hero.x + 60);
  await page.keyboard.up("ArrowRight");
  expect((await step(page)).hero.y).toBeCloseTo(250, 0);
});

test("a hero that has no nearer free place goes back to its start", async ({ page }) => {
  await runTo600(page);
  const lines = said(page);
  // The first one holds the hero. The second one closes its left, and the start is on it.
  const blocks = [
    { at: [0, 320], w: 4000, h: 40 },
    { at: [850, -330], w: 1500, h: 1340 },
    { at: [-950, 295], w: 2100, h: 90 },
  ];
  await save(page, CAVE, script(level(CRATE, { hero: { at: [80, 230] }, blocks })));
  expect((await step(page)).hero.x).toBe(80);
  expect(lines.join("\n")).toContain(
    "The save put the hero inside level.blocks.1. It is now back at its start: [80, 230].",
  );
});

test("a hero that fell out of its level goes back to its start, not on for ever", async ({
  page,
}) => {
  await runTo600(page);
  const lines = said(page);
  await save(page, CAVE, script(level(CRATE, { blocks: [{ at: [0, 320], w: 40, h: 40 }] })));
  await until(page, ({ hero }) => hero.y > 500);
  await save(page, CAVE, script(level(CRATE)));
  expect(await step(page)).toMatchObject({ hero: { x: 0 }, heard: ["reload"] });
  expect(lines.join("\n")).toContain(
    "The hero fell under the level. It is now back at its start: [0, 280].",
  );
});

test("a hero on a floor of the game, under its level, keeps its place", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.caveTools?.go("Attic"));
  await page.keyboard.down("ArrowLeft");
  await until(page, ({ hero }) => hero.x < -520);
  await page.keyboard.up("ArrowLeft");
  await until(page, ({ hero }) => hero.y > 579);
  await step(page);
  const { hero } = await step(page);
  await save(page, ATTIC, SAVED_ATTIC.replace("w: 1000", "w: 990"), "Attic");
  await step(page);
  const after = await step(page);
  expect(after.hero).toEqual(hero);
  // One event for the hero of each of the two levels.
  expect([...after.heard].sort()).toEqual(["other", "reload"]);
});

test("a scene with two levels keeps the hero of each one at its place", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.caveTools?.go("Attic"));
  await until(page, ({ hero }) => hero.y < 200);
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x > 150);
  await page.keyboard.up("ArrowRight");
  await step(page);
  const { hero } = await step(page);
  // The two heroes read the same keys.
  const both = () =>
    Promise.all([there(page, "hero", hero.x, 80), there(page, "hero", hero.x + 1000, 80)]);
  expect(await both()).toEqual([true, true]);
  await save(page, ATTIC, SAVED_ATTIC.replace("w: 1000", "w: 990"), "Attic");
  await step(page);
  await step(page);
  expect(await both()).toEqual([true, true]);
});

test("a save of a level that is not on the screen does not touch the hero", async ({ page }) => {
  const state = await runTo600(page);
  await save(page, ATTIC, SAVED_ATTIC.replace("at: [50, 80]", "at: [70, 80]"), "Attic");
  expect(await step(page)).toEqual(state);
  // The first visit of the new level is not the end of a save.
  await page.evaluate(() => window.caveTools?.go("Attic"));
  await until(page, ({ hero }) => hero.y < 200);
  expect(await step(page)).toMatchObject({ hero: { x: 70 }, heard: [], points: 0 });
});

test("a hero that is no more there starts again at its start", async ({ page }) => {
  await runTo600(page);
  await page.evaluate(() => window.caveTools?.removeHero());
  await page.clock.runFor(32);
  await save(page, CAVE, script(level(CRATE)));
  expect(await step(page)).toMatchObject({ hero: { x: 0 }, heard: ["reload"], points: 0 });
});

test("a level in JSON reloads like a level in TypeScript", async ({ page }) => {
  const { hero } = await runTo600(page);
  const name = `cave-${test.info().repeatEachIndex}.json`;
  const json = path.join(levels, name);
  await write(json, JSON.stringify(level(CRATE)));
  const says = "console.info(JSON.stringify(data));";
  await save(page, CAVE, `import data from "./${name}";\nexport const cave = data;\n${says}\n`);
  await save(page, json, JSON.stringify(level(MOVED)));
  expect(await step(page)).toMatchObject({ hero, heard: ["reload"], points: 0 });
  await step(page);
  expect([await there(page, "ground", 300, 0), await there(page, "ground", 400, 0)]).toEqual([
    false,
    true,
  ]);
  expect(await samePage(page)).toBe(true);
});

test("a syntax error keeps the game running, and the next good save is applied", async ({
  page,
}) => {
  const { hero } = await runTo600(page);
  // When the first save of a page has a mistake, Vite loads the page again at the next good one.
  await save(page, CAVE, script(level(CRATE)));
  await step(page);
  await write(CAVE, "export const cave = { hero: {{{\n");
  await expect(page.locator("vite-error-overlay")).toBeAttached();
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero: { x } }) => x > hero.x + 100);
  await page.keyboard.up("ArrowRight");
  await step(page);
  const later = await step(page);
  await save(page, CAVE, script(level(MOVED)));
  expect(await step(page)).toMatchObject({ hero: later.hero, heard: ["reload"] });
  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  expect(await samePage(page)).toBe(true);
});

test("a wrong value shows its message on the page, and the game goes on after the fix", async ({
  page,
}) => {
  const { hero } = await runTo600(page);
  const message = messages(page);
  await expect(message).toHaveCount(0);
  await save(page, CAVE, script(level([400, 0, 40, 0])));
  // The scene, the mistake and its fix, the page of this error, then the line that asks for the level.
  const wrong = (side: string) =>
    new RegExp(
      `^scene Level\\n\\[usePlatformerLevel\\(\\)\\] The level cannot start:\\n- level\\.blocks\\.1\\.${side} is 0\\. Give a finite number above 0\\.\\nSee \\S+#platformer-level-invalid .*\\n\\S*src/scenes/Level\\.ts:\\d+`,
    );
  await expect(message).toHaveText(wrong("h"), { useInnerText: true });
  // One message, the one of the last save.
  await save(page, CAVE, script(level([400, 0, 0, 40])));
  await expect(message).toHaveText(wrong("w"), { useInnerText: true });
  await save(page, CAVE, script(level(MOVED)));
  await expect(message).toHaveCount(0);
  expect(await step(page)).toMatchObject({ hero, heard: ["reload"], points: 0 });
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero: { x } }) => x > hero.x + 50);
  await page.keyboard.up("ArrowRight");
  expect(await samePage(page)).toBe(true);
});
