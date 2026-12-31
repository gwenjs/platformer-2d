/** The game of `template/` under its own `gwen dev`, as a beginner plays it and changes it. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { root } from "../support/repo.js";
import { mark, messages, samePage, save, warm, write } from "./support/save.js";
import { middleOfView } from "./support/screen.js";
import { finish, look, open } from "./support/template.js";
import type { Drawn, Seen } from "./support/template.js";

const folder = path.join(process.env["E2E_GAMES"] ?? "", "template.dev");
const MEADOW = path.join(folder, "src/levels/meadow.ts");
const tutorial = readFileSync(path.join(root, "docs/guide/your-first-platformer.md"), "utf8");
/** The first level that the tutorial tells to write. */
const [, FIRST = ""] = /^```ts\n\/\/ src\/levels\/meadow\.ts\n(.*?)^```$/ms.exec(tutorial) ?? [];

test.beforeAll(({ browser }) => warm(browser));

/** What is said of a height of 0 in the second block of this file. */
const MISTAKE =
  "[platformerLevel()] The level cannot start:\n- level.blocks.1.h is 0. Give a finite number above 0.";

type Ends = readonly [from: number, to: number];
/** The left end of the first block of `src/levels/meadow.ts`, and the right end of the last one. */
const ENDS: Ends = [280 - 400, 1240 + 360];
/**
 * How far the picture of the hero is from its place on the screen: where the view is, when it follows
 * the hero between the ends of the level. The view is late by 40 when the hero runs: 240 units per
 * second, and it makes a tenth of its way at each step of 1/60.
 */
const away = ({ x, left }: Drawn, ends = ENDS) =>
  Math.abs(left - (x - 20 - middleOfView(x, ends, 1280) + 640));

/** Plays the first level up to its door, 1,500 units further. The view follows the hero all the way. */
async function play(page: Page, floors: readonly number[], ends = ENDS): Promise<Seen> {
  const aways: number[] = [];
  const see = ({ hero: [hero], door: [door] }: Seen) => {
    // On its first picture, the next level has not put each thing in its place.
    if (hero !== undefined && door?.x === 1500) aways.push(away(hero, ends));
  };
  const end = await finish(page, floors, { see });
  expect(end.hero[0]?.x).toBeGreaterThan(1400);
  expect(aways.length).toBeGreaterThan(1);
  expect(Math.max(...aways)).toBeLessThan(60);
  return end;
}

/**
 * A copy of the game, with no cache. Playwright asks each server of its config for a page before the
 * tests, and Vite finds the packages then: the server of this copy is one that nothing asked.
 */
function justInstalled(): string {
  const copy = mkdtempSync(`${folder}.`);
  const cache = path.join(folder, "node_modules/.vite");
  cpSync(folder, copy, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (from) => from !== cache,
  });
  return copy;
}

/** Starts the dev server of the game in `cwd`, as its player does. It asks the server for nothing. */
async function start(cwd: string) {
  const server = spawn(path.join(cwd, "node_modules/.bin/gwen"), ["dev", "--port", "4191"], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ended = false;
  const end = once(server, "exit").then(() => void (ended = true));
  const stop = async () => {
    server.kill();
    await end;
  };
  let said = "";
  for (const output of [server.stdout, server.stderr])
    output.on("data", (text) => void (said += stripVTControlCharacters(`${text}`)));
  // The address that it says: when another program has the port, it takes the next one.
  const address = () => /http:\/\/localhost:\d+\//.exec(said)?.[0] ?? "";
  await expect
    .poll(() => ended || address(), { timeout: 30_000 })
    .not.toBe("")
    .catch(() => undefined);
  if (ended || address() === "") {
    await stop();
    throw new Error(`gwen dev did not start. It said:\n${said}`);
  }
  return { url: address(), stop };
}

test("the game is played up to its door, and the camera follows the hero", async ({ page }) => {
  const problems = await open(page);
  expect((await play(page, [680])).slime).toEqual([]);
  expect(problems).toEqual([]);
});

test("the first level of the tutorial, saved while the game runs, is there at once", async ({
  page,
}) => {
  const before = readFileSync(MEADOW, "utf8");
  const problems = await open(page);
  await mark(page);
  try {
    await save(page, MEADOW, FIRST);
    await page.clock.runFor(100);
    const level = await look(page);
    expect([level.ground.length, level.coin.length, level.slime.length]).toEqual([3, 2, 0]);
    expect((await play(page, [150, 340], [700 - 850, 700 + 850])).coin).toEqual([]);
    expect(await samePage(page)).toBe(true);
    expect(problems).toEqual([]);
  } finally {
    writeFileSync(MEADOW, before);
  }
});

test("a height of 0 in the file of a level shows its message on the page, read by the build or not, and it goes away with the fix", async ({
  page,
}) => {
  const before = readFileSync(MEADOW, "utf8");
  const wrong = before.replace("w: 120, h: 40", "w: 120, h: 0");
  const line = wrong.split("\n").findIndex((text) => text.includes("h: 0 ")) + 1;
  expect(line).toBeGreaterThan(0);
  const overlay = page.locator("vite-error-overlay");
  await open(page);
  await mark(page);
  try {
    // When the first save of a page has a mistake, Vite loads the page again at the next good one.
    await save(page, MEADOW, FIRST);
    await write(MEADOW, wrong);
    await expect(overlay).toContainText(MISTAKE);
    await expect(overlay).toContainText(`src/levels/meadow.ts:${line}:`);
    await save(page, MEADOW, before);
    await expect(overlay).toHaveCount(0);
    await page.clock.runFor(100);
    const level = await look(page);
    expect([level.hero.length, level.ground.length, level.slime.length]).toEqual([1, 3, 1]);
    // The build does not read a `const` that holds an object: the running game says the same.
    const step = "{ at: [400, 220], w: 120, h: 0 }";
    const unread = wrong.replace(step, "step").replace("/** The", `const step = ${step};\n/** The`);
    expect(unread).toContain("const step");
    await write(MEADOW, unread);
    await expect(messages(page)).toContainText(MISTAKE, { useInnerText: true });
    await expect(overlay).toHaveCount(0);
    await save(page, MEADOW, before);
    await expect(messages(page)).toHaveCount(0);
    expect(await samePage(page)).toBe(true);
  } finally {
    writeFileSync(MEADOW, before);
  }
});

test("a game that was just installed has a hero that the camera follows at its first page, and plays the same at its second start", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const fresh = justInstalled();
  const cache = path.join(fresh, "node_modules/.vite/deps/_metadata.json");
  expect(existsSync(cache)).toBe(false);

  // At this first start, Vite finds the packages of the game and makes its cache.
  const first = await start(fresh);
  try {
    await page.goto(first.url, { waitUntil: "networkidle" });
    let hero: Drawn | undefined;
    const see = async () => {
      hero = await look(page).then(
        (seen) => seen.hero[0],
        () => undefined,
      );
      return hero;
    };
    // At its start, on the ground: a picture that has no place yet is at 0, 0.
    await expect.poll(async () => (await see())?.y ?? 0, { timeout: 30_000 }).toBeCloseTo(280, 0);
    // Under 520, the view is at the end of the level. A view that does not follow would stay there.
    // Looks often: the ground ends at 680, and a hero that falls is back where this proves nothing.
    await page.keyboard.down("ArrowRight");
    await expect.poll(async () => (await see())?.x ?? 0, { intervals: [20] }).toBeGreaterThan(600);
    await page.keyboard.up("ArrowRight");
    await expect.poll(async () => hero && (await see()) && away(hero)).toBeLessThan(5);
  } finally {
    await first.stop();
  }

  // The page asks for its server until it is back.
  await page.close();
  const packages = readFileSync(cache, "utf8");
  const second = await start(fresh);
  try {
    const again = await context.newPage();
    const problems = await open(again, second.url);
    expect((await play(again, [680])).slime).toEqual([]);
    expect(problems).toEqual([]);
    // Vite took the packages from its cache: it did not make them again.
    expect(readFileSync(cache, "utf8")).toBe(packages);
  } finally {
    await second.stop();
  }
});

test("a game that was just installed loads its page once, with no error", async ({ page }) => {
  test.setTimeout(60_000);
  let loads = 0;
  const problems: string[] = [];
  page.on("framenavigated", () => void (loads += 1));
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (line) => {
    if (line.type() === "error") problems.push(line.text());
  });
  const server = await start(justInstalled());
  try {
    await page.goto(server.url, { waitUntil: "networkidle" });
    await expect.poll(async () => (await look(page)).hero.length).toBe(1);
    expect({ loads, problems }).toEqual({ loads: 1, problems: [] });
  } finally {
    await server.stop();
  }
});
