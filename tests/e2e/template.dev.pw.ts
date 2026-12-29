/** The game of `template/` under its own `gwen dev`, as a beginner plays it and changes it. */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { root } from "../support/repo.js";
import { mark, samePage, save } from "./support/save.js";
import { finish, look, open } from "./support/template.js";
import type { Seen } from "./support/template.js";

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
  expect(away(lefts)).toBeLessThan(100);
  return end;
}

// The first page of a game that was just installed: Vite has no cache yet, finds the packages, and
// loads the page again by itself. The player does nothing for that, and plays with the real clock.
test("with an empty cache, the first page has a hero that the camera follows", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = () =>
    look(page).then(
      (seen) => seen.hero[0],
      () => undefined,
    );
  await expect.poll(hero, { timeout: 30_000 }).toMatchObject({ x: 0 });
  const start = await hero();
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await hero())?.x ?? 0).toBeGreaterThan(300);
  const end = await hero();
  await page.keyboard.up("ArrowRight");
  expect(away([start?.left ?? NaN, end?.left ?? NaN])).toBeLessThan(100);
});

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
    await save(page, MEADOW, before);
  }
});

test("a second start, with a full cache, plays the same", async ({ page }) => {
  const cache = path.join(folder, "node_modules/.vite/deps/_metadata.json");
  const packages = readFileSync(cache, "utf8");
  const url = "http://localhost:4190/";
  const gwen = path.join(folder, "node_modules/.bin/gwen");
  const server = spawn(gwen, ["dev", "--port", "4190"], { cwd: folder, stdio: "inherit" });
  try {
    const answers = () =>
      page.request.get(url).then(
        (answer) => answer.ok(),
        () => false,
      );
    await expect.poll(answers, { timeout: 30_000 }).toBe(true);
    const problems = await open(page, url);
    expect((await play(page, [680])).slime).toEqual([]);
    expect(problems).toEqual([]);
    // Vite took the packages from its cache: it did not make them again.
    expect(readFileSync(cache, "utf8")).toBe(packages);
  } finally {
    server.kill();
  }
});
