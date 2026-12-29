/** The game of `template/` under its own `gwen dev`, as a beginner plays it and changes it. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { root } from "../support/repo.js";
import { mark, samePage, save } from "./support/save.js";
import { finish, look, open } from "./support/template.js";
import type { Drawn, Seen } from "./support/template.js";

const folder = path.join(process.env["E2E_GAMES"] ?? "", "template.dev");
const MEADOW = path.join(folder, "src/levels/meadow.ts");
const tutorial = readFileSync(path.join(root, "docs/guide/your-first-platformer.md"), "utf8");
/** The first level that the tutorial tells to write. */
const [, FIRST = ""] = /^```ts\n\/\/ src\/levels\/meadow\.ts\n(.*?)^```$/ms.exec(tutorial) ?? [];

/** How far the hero goes on the screen from its first place there. When the view stays, that is as far as in the level. */
const away = ([first = 0, ...lefts]: readonly number[]) =>
  Math.max(...lefts.map((left) => Math.abs(left - first)));

/** Plays the first level up to its door, 1,500 units further. The view follows the hero all the way. */
async function play(page: Page, floors: readonly number[]): Promise<Seen> {
  const lefts: number[] = [];
  const see = ({ hero: [hero], door: [door] }: Seen) => {
    // On its first picture, the next level has not put each thing in its place.
    if (hero !== undefined && door?.x === 1500) lefts.push(hero.left);
  };
  const end = await finish(page, floors, { see });
  expect(end.hero[0]?.x).toBeGreaterThan(1400);
  expect(lefts.length).toBeGreaterThan(0);
  expect(away(lefts)).toBeLessThan(100);
  return end;
}

/** Starts the dev server of the game in `cwd`, as its player does. It asks the server for nothing. */
async function start(cwd: string) {
  const server = spawn(path.join(cwd, "node_modules/.bin/gwen"), ["dev", "--port", "4191"], {
    cwd,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const ended = once(server, "exit");
  const stop = async () => {
    server.kill();
    await ended;
  };
  let said = "";
  server.stdout.on("data", (text) => void (said += stripVTControlCharacters(`${text}`)));
  // The address that it says: when another program has the port, it takes the next one.
  const address = () => /http:\/\/localhost:\d+\//.exec(said)?.[0] ?? "";
  try {
    await expect.poll(address, { timeout: 30_000 }).not.toBe("");
  } catch (error) {
    await stop();
    throw error;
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
    expect((await play(page, [150, 340])).coin).toEqual([]);
    expect(await samePage(page)).toBe(true);
    expect(problems).toEqual([]);
  } finally {
    writeFileSync(MEADOW, before);
  }
});

// Playwright asks each server of its config for a page before the tests: the one of this game is not
// at its first page any more. So the game that was just installed is a copy, with no cache.
test("a game that was just installed has a hero that the camera follows at its first page, and plays the same at its second start", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const fresh = `${folder}.fresh`;
  const caches = path.join(folder, "node_modules/.vite");
  cpSync(folder, fresh, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (from) => from !== caches,
  });
  const cache = path.join(fresh, "node_modules/.vite/deps/_metadata.json");
  expect(existsSync(cache)).toBe(false);

  // Vite finds the packages, and may load the page again by itself: the player does nothing for that.
  const first = await start(fresh);
  try {
    await page.goto(first.url, { waitUntil: "networkidle" });
    let hero: Drawn | undefined;
    const x = async () => {
      hero = await look(page).then(
        (seen) => seen.hero[0],
        () => undefined,
      );
      return hero?.x;
    };
    await expect.poll(x, { timeout: 30_000 }).toBe(0);
    const left = hero?.left ?? NaN;
    await page.keyboard.down("ArrowRight");
    await expect.poll(x).toBeGreaterThan(300);
    await page.keyboard.up("ArrowRight");
    expect(away([left, hero?.left ?? NaN])).toBeLessThan(100);
  } finally {
    await first.stop();
  }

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
