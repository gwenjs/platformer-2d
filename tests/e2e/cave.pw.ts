/** A level of 20 lines with the ready actors, the keys of the kit and a camera, in real Chromium. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { colors, go, heroLook, load, now, open, started, until } from "./support/cave.js";
import type { Cave } from "./support/cave.js";
import { frame, holdFrames } from "./support/frames.js";
import { box, middleOfView } from "./support/screen.js";
import { GRAVITY, READY, scripts, WORLD } from "./support/scripts.js";

const standing = ({ hero }: Cave) => Math.abs(hero.y - 280) < 1;

/** It shows all of the first level, from any place of the hero. */
const WIDE = { width: 2900, height: 600 };
const BRICK = "#9c6644";
const MORTAR = "#462819";
const WHITE = "#ffffff";

test("the first frame of a level shows the pictures of its actors", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const problems = await open(page);
  const { hero } = await now(page);
  const seen = async (...places: (readonly [number, number])[]) => colors(page, places);

  // 40 by 40 on a body of 20 by 40: the hat goes out of the body, and the feet are on the floor.
  const { x, y } = hero;
  expect(await seen([x - 11, y - 18], [x - 7, y + 18], [x - 18, y - 10])).toEqual([
    "#d62839",
    "#1d3557",
    WHITE,
  ]);
  expect(await heroLook(page)).toMatchObject({ state: "idle", facing: 1 });
  // The enemy goes to the right: its eye is there. It has holes between its feet.
  expect(await seen([320 + 11, 275], [320 - 11, 275], [320 - 5, 298])).toEqual([
    WHITE,
    "#8338ec",
    WHITE,
  ]);
  // The first picture of the coin is a disc.
  expect(await seen([40, 270], [50, 270], [27, 257])).toEqual(["#ffbe0b", "#ffbe0b", WHITE]);
  // A brick is 20 by 20, in a wall of 700 as in one of 400.
  for (const left of [-100, 1000]) {
    const wall = await seen(
      [left + 5, 305],
      [left + 19, 305],
      [left + 25, 305],
      [left + 399, 305],
      [left + 5, 309],
      [left + 5, 329],
      [left + 9, 315],
      [left + 19, 315],
    );
    const bricks = [BRICK, MORTAR, BRICK, MORTAR, MORTAR, MORTAR, MORTAR, BRICK];
    expect([left, ...wall]).toEqual([left, ...bricks]);
  }
  // This one has no look: it is still a box.
  expect(await seen([750, 310])).toEqual(["#e76f51"]);
  expect(problems).toEqual([]);
});

test("the pictures are on the renderer of the config, and the score is a text of the page", async ({
  page,
}, { project }) => {
  await page.setViewportSize(WIDE);
  await open(page);
  expect(await heroLook(page)).toMatchObject({ state: "idle" });
  // Three.js and the canvas renderer draw in a canvas: with no canvas, their pictures are gone.
  await page.addStyleTag({ content: "canvas { visibility: hidden; }" });
  const { state } = await heroLook(page);
  expect(state).toBe(["cave.three", "cave.canvas"].includes(project.name) ? undefined : "idle");
  await expect(page.locator('[data-gwen-hud="score"]')).toBeVisible();
  await expect(page.locator('[data-gwen-hud="score"]')).toHaveText("SCORE 0");
});

test("the game on one canvas has no renderer-html, on its disk or in its page", async ({ page }, {
  project: { name },
}) => {
  const onCanvas = name === "cave.canvas";
  const store = path.join(process.env["E2E_GAMES"] ?? "", name, "node_modules/.pnpm");
  const renderers = readdirSync(store)
    .map((folder) => folder.split("@")[1])
    .filter((folder) => /^gwenjs\+renderer-(?!core)/.test(folder ?? ""));
  expect(renderers.includes("gwenjs+renderer-html")).toBe(!onCanvas);
  await open(page);
  const layers = await page
    .locator("[data-gwen-layer]")
    .evaluateAll((all) => all.map((layer) => layer.getAttribute("data-gwen-layer")));
  expect(layers.some((layer) => layer?.startsWith("renderer:html:"))).toBe(!onCanvas);
  if (onCanvas) expect(renderers).toEqual(["gwenjs+renderer-canvas"]);
});

test("the hero turns, runs and jumps, and its picture says so", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const problems = await open(page);
  await page.keyboard.down("ArrowLeft");
  await until(page, ({ hero }) => hero.x < -30);
  expect(await heroLook(page)).toMatchObject({ state: "run", facing: -1 });
  await page.keyboard.up("ArrowLeft");

  await page.keyboard.down("ArrowRight");
  await until(page, ({ hero }) => hero.x > 0);
  const run = new Set<string>();
  for (let i = 0; i < 6; i += 1) {
    const look = await heroLook(page);
    expect(look).toMatchObject({ state: "run", facing: 1 });
    run.add(look.shirt);
    await page.clock.runFor(64);
  }
  // The four pictures of the clip `run`, 12 each second.
  expect(run.size).toBe(4);

  await page.keyboard.down("Space");
  await until(page, ({ hero }) => hero.y < 240);
  expect(await heroLook(page)).toMatchObject({ state: "jump", facing: 1 });
  const way = await until(page, ({ hero }) => hero.y < 165);
  await until(page, ({ hero }) => hero.y > 175);
  expect(way.length).toBeGreaterThan(5);
  expect(await heroLook(page)).toMatchObject({ state: "fall", facing: 1 });
  expect(problems).toEqual([]);
});

for (const rate of [60, 120, 144]) {
  test(`at ${rate} frames a second, a hero that lands stands on the floor only`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 600 });
    await holdFrames(page);
    await page.goto("/");
    const next = () => frame(page, 1000 / rate);
    await expect
      .poll(
        async () => {
          await next();
          return page.evaluate(() => window.cave !== undefined);
        },
        { intervals: [20] },
      )
      .toBe(true);
    /** How low the screen shows one of these shirts of `hero.png`. */
    const low = async (...shirts: string[]) => {
      for (const shirt of shirts) {
        const { left, right, bottom } = await box(page, shirt);
        if (right > left) return bottom;
      }
      return undefined;
    };
    const idle = () => low("#143cc8", "#1450c8");
    const floor = (await idle()) ?? NaN;
    await page.keyboard.down("Space");
    const standing: number[] = [];
    let falls = 0;
    // The jump lasts one second. The pictures of its end are read, one frame after the other.
    for (let i = 0; i < rate * 1.2; i += 1) {
      await next();
      if (i === 4) await page.keyboard.up("Space");
      if (falls === 0 && (await low("#14c8c8")) === undefined) continue;
      falls += 1;
      const now = await idle();
      if (now !== undefined) standing.push(floor - now);
    }
    expect(falls).toBeGreaterThan(5);
    expect(standing.length).toBeGreaterThan(3);
    expect(Math.max(...standing)).toBeLessThanOrEqual(1);
  });
}

test("a coin turns", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await open(page);
  // 8 pictures a second: the third one is 6 wide, and not 30.
  await page.clock.runFor(300);
  expect(
    await colors(page, [
      [40, 270],
      [50, 270],
    ]),
  ).toEqual(["#ffbe0b", WHITE]);
});

test("a level starts when its pictures are there, not before", async ({ page }) => {
  let send = () => {};
  const sent = new Promise<void>((done) => (send = done));
  let asked = false;
  await page.route(/\/hero[-\w]*\.png$/, async (route) => {
    asked = true;
    await sent;
    await route.continue();
  });
  const problems = await load(page);
  const frame = async () => {
    await page.clock.runFor(16);
    return asked;
  };
  await expect.poll(frame, { intervals: [20] }).toBe(true);
  for (let i = 0; i < 60; i += 1) await frame();
  expect(await page.evaluate(() => window.cave)).toBeUndefined();
  send();
  await started(page);
  expect(await heroLook(page)).toMatchObject({ state: "idle" });
  expect(problems).toEqual([]);
});

test("a level does not load the pictures of another one", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const files: string[] = [];
  page.on("request", (request) => {
    const file = /\/(\w+)[-\w]*\.png/.exec(request.url())?.[1];
    if (file !== undefined) files.push(file);
  });
  await open(page);
  expect([...new Set(files)].sort()).toEqual(["brick", "coin", "hero", "slime"]);
  await go(page, "Attic");
  expect(files).toContain("stone");
  expect(await colors(page, [[-495, 105]])).toEqual(["#6c757d"]);
});

test("with no picture, each ready actor is a box of its size", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const problems = await open(page);
  await go(page, "Boxes");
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
  expect(Math.min(...jump.map(({ hero }) => hero.y))).toBeLessThan(180);

  // The platform: it carries a hero that holds no key.
  const way = await until(page, (state) => standing(state) && state.hero.x > 540);
  await page.keyboard.down("Space");
  way.push(...(await until(page, ({ hero }) => hero.y < 200)));
  way.push(...(await until(page, standing)));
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
  way.push(...(await until(page, standing)));
  const end = way.at(-1);
  expect(end?.hero.x).toBeGreaterThan(1000);
  // The screen shows 1280 by 720 units. From left to right the view is on the hero, between the ends
  // of the level: -100 and 1400. Its bottom rests on the one of the level, 340: a jump is under -20.
  for (const { hero, camera } of [...jump, ...way, ...carried]) {
    expect(Math.abs(camera.x - middleOfView(hero.x, [-100, 1400], 1280))).toBeLessThan(10);
    expect(camera.y).toBe(340 - 720 / 2);
  }
  expect(jump[0]?.camera.x).toBe(540);
  expect(end?.camera.x).toBe(760);
  expect(end?.heard).toEqual(["coin", "coin", "stomp"]);
  expect(problems).toEqual([]);
});

test("a game with one level carries nothing of the world", () => {
  const code = scripts();
  expect(code).toContain("platformer:coin");
  expect(code).not.toMatch(WORLD);
});

test("a game with no gravity in its levels carries no code for it", () => {
  expect(scripts()).not.toMatch(GRAVITY);
});

test("the game carries the ready actors, or only its own copies of them", () => {
  const ejected = test.info().project.name.includes(".eject");
  expect(READY.test(scripts())).toBe(!ejected);
});
