/** A level that is saved while the game runs, on the dev server of GWEN, in real Chromium. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { now, open, until } from "./support/cave.js";
import type { Cave } from "./support/cave.js";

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

/** Vite does not see a change that comes less than 50 ms after another one of the same file. */
async function write(file: string, text: string): Promise<void> {
  await new Promise((done) => setTimeout(done, 100));
  writeFileSync(file, text);
}
let saves = 0;
/**
 * Saves a file of the game, and waits for GWEN to say that the scene is swapped. The file says when
 * the page reads it: on a slow machine, GWEN may still talk about the save before.
 */
async function save(page: Page, file: string, text: string, scene = "Level"): Promise<void> {
  // A JSON file says nothing itself: the file that imports it says its text.
  const json = file.endsWith(".json");
  const mark = json ? text : `save ${(saves += 1)}`;
  let read = false;
  const applied = page.waitForEvent("console", (line) => {
    read ||= line.text() === mark;
    return read && line.text().includes(`[GWEN HMR] applied scene ${scene}`);
  });
  await Promise.all([applied, write(file, json ? text : `${text}console.info("${mark}");\n`)]);
}
const there = (page: Page, group: "ground" | "hero", x: number, y: number) =>
  page.evaluate((at) => window.caveTools?.there(...at), [group, x, y] as const);
const reloaded = ({ heard }: Cave) => heard.includes("reload");
/** Runs one frame. */
async function frame(page: Page): Promise<Cave> {
  await page.clock.runFor(16);
  return now(page);
}

/** The hero ran to 600 on the level of this file, and took its coin. */
async function runTo600(page: Page): Promise<Cave> {
  await open(page);
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x >= 600);
  await page.keyboard.up("ArrowRight");
  await frame(page);
  const state = await frame(page);
  expect(state).toMatchObject({ heard: ["coin"], points: 1 });
  expect(state.hero.x).toBeLessThan(620);
  await page.evaluate(() => history.replaceState("same page", ""));
  return state;
}
/** What the console says from now on. */
function said(page: Page): string[] {
  const lines: string[] = [];
  page.on("console", (line) => void lines.push(line.text()));
  return lines;
}
/** The page did not load again. */
const samePage = (page: Page) => page.evaluate(() => history.state === "same page");

// At its first page, Vite finds the packages of the game, and loads the page again.
test.beforeAll(async ({ browser }) => {
  writeFileSync(CAVE, script(level(CRATE)));
  const page = await browser.newPage();
  await page.goto("/", { waitUntil: "networkidle" });
  await page.close();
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
  expect(await frame(page)).toMatchObject({ hero, heard: ["reload"] });
  await frame(page);
  expect([await there(page, "ground", 300, 0), await there(page, "ground", 400, 0)]).toEqual([
    false,
    true,
  ]);
  expect(await samePage(page)).toBe(true);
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
    await frame(page);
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
  expect((await frame(page)).points).toBe(0);
  await page.keyboard.down("ArrowRight");
  expect((await until(page, ({ hero }) => hero.x > 850)).at(-1)?.points).toBe(1);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowLeft");
  expect((await until(page, ({ hero }) => hero.x < 50)).at(-1)?.points).toBe(2);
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
  expect((await frame(page)).hero.y).toBeCloseTo(250, 0);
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
  expect((await frame(page)).hero.x).toBe(80);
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
  expect(await frame(page)).toMatchObject({ hero: { x: 0 }, heard: ["reload"] });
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
  await frame(page);
  const { hero } = await frame(page);
  await save(page, ATTIC, SAVED_ATTIC.replace("w: 1000", "w: 990"), "Attic");
  await frame(page);
  const after = await frame(page);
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
  await frame(page);
  const { hero } = await frame(page);
  // The two heroes read the same keys.
  const both = () =>
    Promise.all([there(page, "hero", hero.x, 80), there(page, "hero", hero.x + 1000, 80)]);
  expect(await both()).toEqual([true, true]);
  await save(page, ATTIC, SAVED_ATTIC.replace("w: 1000", "w: 990"), "Attic");
  await frame(page);
  await frame(page);
  expect(await both()).toEqual([true, true]);
});

test("a save of a level that is not on the screen does not touch the hero", async ({ page }) => {
  const state = await runTo600(page);
  await save(page, ATTIC, SAVED_ATTIC.replace("at: [50, 80]", "at: [70, 80]"), "Attic");
  expect(await frame(page)).toEqual(state);
  // The first visit of the new level is not the end of a save.
  await page.evaluate(() => window.caveTools?.go("Attic"));
  const [first] = (await until(page, ({ hero }) => hero.y < 200)).slice(-1);
  expect(first).toMatchObject({ hero: { x: 70 }, heard: [], points: 0 });
});

test("a hero that is no more there starts again at its start", async ({ page }) => {
  await runTo600(page);
  await page.evaluate(() => window.caveTools?.removeHero());
  await page.clock.runFor(32);
  await save(page, CAVE, script(level(CRATE)));
  expect(await frame(page)).toMatchObject({ hero: { x: 0 }, heard: ["reload"], points: 0 });
});

test("a level in JSON reloads like a level in TypeScript", async ({ page }) => {
  const { hero } = await runTo600(page);
  const name = `cave-${test.info().repeatEachIndex}.json`;
  const json = path.join(levels, name);
  await write(json, JSON.stringify(level(CRATE)));
  const says = "console.info(JSON.stringify(data));";
  await save(page, CAVE, `import data from "./${name}";\nexport const cave = data;\n${says}\n`);
  await save(page, json, JSON.stringify(level(MOVED)));
  expect(await frame(page)).toMatchObject({ hero, heard: ["reload"], points: 0 });
  await frame(page);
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
  await frame(page);
  await write(CAVE, "export const cave = { hero: {{{\n");
  await expect(page.locator("vite-error-overlay")).toBeAttached();
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero: { x } }) => x > hero.x + 100);
  await page.keyboard.up("ArrowRight");
  await frame(page);
  const later = await frame(page);
  await save(page, CAVE, script(level(MOVED)));
  expect(await frame(page)).toMatchObject({ hero: later.hero, heard: ["reload"] });
  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  expect(await samePage(page)).toBe(true);
});

test("a wrong value shows its message on the page, and the game goes on after the fix", async ({
  page,
}) => {
  const { hero } = await runTo600(page);
  const message = page.getByRole("alert");
  await expect(message).toHaveCount(0);
  await save(page, CAVE, script(level([400, 0, 40, 0])));
  await expect(message).toHaveText(
    "The level cannot start:\n- level.blocks.1.h is 0. Give a finite number above 0.",
  );
  // One message, the one of the last save.
  await save(page, CAVE, script(level([400, 0, 0, 40])));
  await expect(message).toHaveText(
    "The level cannot start:\n- level.blocks.1.w is 0. Give a finite number above 0.",
  );
  await save(page, CAVE, script(level(MOVED)));
  await expect(message).toHaveCount(0);
  expect(await frame(page)).toMatchObject({ hero, heard: ["reload"], points: 0 });
  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero: { x } }) => x > hero.x + 50);
  await page.keyboard.up("ArrowRight");
  expect(await samePage(page)).toBe(true);
});
