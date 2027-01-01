/** The game of `template/`, made from the packed kit as `gwen init` makes it, then built. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { expect, test } from "@playwright/test";
import { root } from "../support/repo.js";
import { finish, heroOf, look, open } from "./support/template.js";
import type { Drawn, Seen } from "./support/template.js";

declare global {
  interface Window {
    heard?: number[];
  }
}
const hud = (name: string) => `[data-gwen-hud="${name}"]`;

test("fills the window with its sky and no scroll bar, and says its keys", async ({ page }) => {
  await open(page);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const sizes = await page.evaluate(() => {
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = document.documentElement;
    const { x, y, width, height } = document.body.getBoundingClientRect();
    return {
      client: [clientWidth, clientHeight, scrollWidth, scrollHeight],
      body: [x, y, width, height],
    };
  });
  expect(sizes).toEqual({ client: [width, height, width, height], body: [0, 0, width, height] });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(169, 222, 249)");
  await expect(page.locator(hud("keys"))).toHaveText("Arrows: run\nSpace: jump");
  await expect(page.locator(hud("keys"))).toBeInViewport({ ratio: 1 });
});

test("has a hero that breathes, runs, jumps and falls", async ({ page }) => {
  await open(page);
  /** The pictures of the hero, in their order, for some frames. */
  const frames = async (count: number) => {
    const seen = new Set<number>();
    for (let i = 0; i < count; i += 1) {
      await page.clock.runFor(16);
      seen.add((await heroOf(page)).frame);
    }
    return [...seen];
  };
  expect((await frames(70)).sort()).toEqual([0, 1]);
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(100);
  expect((await frames(30)).sort()).toEqual([2, 3, 4, 5]);
  await page.keyboard.up("ArrowRight");
  await page.clock.runFor(200);
  await page.keyboard.down("Space");
  await page.clock.runFor(100);
  expect(await frames(40)).toEqual([6, 7]);
});

test("shows its hero whole when it jumps, and its first picture does not slide", async ({
  page,
}) => {
  await open(page);
  // On its first picture, a level has not put each thing in its place.
  await page.clock.runFor(16);
  const corner = async () => (await look(page)).ground[0] ?? { left: NaN, top: NaN };
  const first = await corner();
  for (let i = 0; i < 30; i += 1) {
    await page.clock.runFor(16);
    const { left, top } = await corner();
    // The hero comes to rest on its floor, by a part of a unit, and the view goes with it.
    expect(Math.hypot(left - first.left, top - first.top)).toBeLessThan(1);
  }
  /** Holds the button for 40 pictures. Gives the highest place of the hero, in the level and on the screen. */
  const jump = async () => {
    const seen: Drawn[] = [];
    await page.keyboard.down("Space");
    for (let i = 0; i < 40; i += 1) {
      await page.clock.runFor(16);
      seen.push(await heroOf(page));
    }
    await page.keyboard.up("Space");
    return { y: Math.min(...seen.map(({ y }) => y)), top: Math.min(...seen.map(({ top }) => top)) };
  };
  /** Runs, jumps when it is at `from`, and stops over `to`. */
  const hop = async (from: number, to: number) => {
    const x = async () => (await heroOf(page)).x;
    await page.keyboard.down("ArrowRight");
    for (let i = 0; i < 100 && (await x()) < from; i += 1) await page.clock.runFor(16);
    await page.keyboard.down("Space");
    for (let i = 0; i < 100 && (await x()) < to; i += 1) await page.clock.runFor(16);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.up("Space");
    await page.clock.runFor(500);
  };
  // A jump goes 120 up at least. The first one is from the ground.
  const ground = await jump();
  expect(ground.y).toBeLessThan(280 - 120);
  expect(ground.top).toBeGreaterThan(0);

  await page.clock.runFor(500);
  await hop(255, 390);
  // The top of the step is at 200, and the hero is 40 high.
  expect((await heroOf(page)).y).toBeCloseTo(180, 0);
  const step = await jump();
  expect(step.y).toBeLessThan(180 - 120);
  expect(step.top).toBeGreaterThan(0);

  // The highest block of the game is in the second level: its top is at 140.
  await finish(page, [680]);
  await page.clock.runFor(500);
  await hop(385, 540);
  await hop(620, 800);
  expect((await heroOf(page)).y).toBeCloseTo(120, 0);
  const highest = await jump();
  expect(highest.y).toBeLessThan(120 - 120);
  expect(highest.top).toBeGreaterThan(0);
});

test("has a door, coins that turn, and a platform and a slime that go back and forth", async ({
  page,
}) => {
  await open(page);
  const seen: Seen[] = [];
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(32);
    seen.push(await look(page));
  }
  expect(new Set(seen.map(({ door }) => door.length))).toEqual(new Set([1]));
  expect([...new Set(seen.map(({ coin }) => coin[0]?.frame))].sort()).toEqual([0, 1, 2, 3]);
  for (const [name, from, to] of [
    ["plank", 740, 820],
    ["slime", 1080, 1320],
  ] as const) {
    const places = seen.map((now) => Math.round(now[name][0]?.x ?? 0));
    expect(Math.min(...places), name).toBeLessThan(from + 5);
    expect(Math.max(...places), name).toBeGreaterThan(to - 5);
  }
});

test("is played from the first level to the second one and back, with the keys", async ({
  page,
}) => {
  const problems = await open(page);
  const meadow = await finish(page, [680]);
  expect(meadow.slime).toEqual([]);
  // The hero does not go up to the coin on the step.
  const left = meadow.coin.length;
  expect([1, 2]).toContain(left);
  // The camera followed it to the door, 1,500 units further.
  expect(meadow.hero[0]?.left).toBeGreaterThan(0);
  expect(meadow.hero[0]?.left).toBeLessThan(page.viewportSize()?.width ?? 0);

  await page.clock.runFor(100);
  await expect(page.locator(hud("score"))).toHaveText(`SCORE ${3 - left}`);
  const cave = await look(page);
  expect([cave.ground.length, cave.coin.length, cave.slime.length]).toEqual([4, 3, 1]);
  const end = await finish(page, [400, 640]);
  expect(end.slime).toEqual([]);
  expect(end.coin.length).toBeLessThan(3);

  await page.clock.runFor(100);
  await expect(page.locator(hud("score"))).toHaveText(`SCORE ${6 - left - end.coin.length}`);
  // The meadow again: no coin came back, and its slime did.
  const back = await look(page);
  expect([back.ground.length, back.coin.length, back.slime.length]).toEqual([3, left, 1]);
  expect(problems).toEqual([]);
});

test("is built with no note on a feature of the engine: its author could do nothing about it", () => {
  const log = path.join(process.env["E2E_GAMES"] ?? "", "template.build.log");
  const lines = stripVTControlCharacters(readFileSync(log, "utf8")).split("\n");
  expect(lines).toContainEqual(expect.stringMatching(/built in/));
  expect(lines.filter((line) => line.includes("[gwen:features]"))).toEqual([]);
});

test("has the text of its licence, in the package that npm gives", () => {
  const text = "LICENSES/CC0-1.0.txt";
  const given = readFileSync(path.join(process.env["E2E_GAMES"] ?? "", "template", text), "utf8");
  expect(given).toBe(readFileSync(path.join(root, "template", text), "utf8"));
});

test("passes its own browser test", () => {
  test.setTimeout(120_000);
  const folder = path.join(process.env["E2E_GAMES"] ?? "", "template");
  // Playwright refuses to start in a worker of another one: its variables stay here.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(TEST_|PLAYWRIGHT_|PW_)/.test(name)),
  );
  for (const command of ["exec playwright install chromium", "test"])
    execFileSync("pnpm", command.split(" "), { cwd: folder, env, stdio: "inherit" });
});

test("plays its own sound for a fall, a hurt, a jump, a stomp, a coin and a door", async ({
  page,
}) => {
  // How long each sound that the browser played is, in hundredths of a second: no two are the same.
  // They are in the order of the calls: a sound takes its place before the browser starts it.
  await page.addInitScript(() => {
    const heard: number[] = (window.heard = []);
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = async function () {
      const place = heard.push(0) - 1;
      await play.call(this);
      heard[place] = Math.round(this.duration * 100);
    };
  });
  const [jump, stomp, coin, hurt, fall, door] = [15, 20, 25, 35, 45, 50] as const;
  const problems = await open(page);
  let from = 0;
  /** The sounds of this part of the game, when each one started. */
  const heard = async () => {
    await expect.poll(() => page.evaluate(() => window.heard?.includes(0))).toBe(false);
    return page.evaluate((from) => window.heard?.slice(from) ?? [], from);
  };
  const next = async () => {
    from += (await heard()).length;
  };
  // The hero runs over the first coin, then into the hole.
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(1500);
  expect(await heard()).toEqual([coin]);
  await page.clock.runFor(3500);
  await page.keyboard.up("ArrowRight");
  expect(await heard()).toEqual([coin, fall]);
  await page.clock.runFor(1000);
  await next();
  // It jumps over the hole and runs into the slime.
  const { slime } = await finish(page, [680], { spares: true });
  expect(slime).toHaveLength(1);
  const run = await heard();
  expect([run[0], run.indexOf(hurt)]).toEqual([jump, run.length - 1]);
  await next();
  // It beats the slime and goes through the door.
  await finish(page, [680]);
  const end = await heard();
  expect(end).toContain(stomp);
  expect(end.indexOf(door)).toBe(end.length - 1);
  expect(problems).toEqual([]);
});
