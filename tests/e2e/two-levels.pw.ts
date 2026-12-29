/** Two levels and a door, with the ready actors and the keyboard: real install, real build, real Chromium. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { warm } from "./support/save.js";
import { READY, scripts, WORLD } from "./support/scripts.js";
import { open, toForest, until } from "./support/two-levels.js";

// The first page of a dev server loads again once Vite knows its packages.
test.beforeAll(async ({ browser }, { project }) => {
  if (project.name.endsWith(".dev")) await warm(browser);
});

test("the hero goes through the door, and arrives at its place in the second level", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await open(page);
  // The hero, the floor, the door and a coin on the way.
  const cave = await until(page, ({ bodies }) => bodies === 4);
  expect(cave.x).toBe(0);
  expect(cave.y).toBeCloseTo(280, 0);

  const forest = await toForest(page);
  expect(forest.x).toBe(300);
  expect(forest.y).toBeCloseTo(480, 0);
  // The coin of the cave still counts.
  expect(forest.points).toBe(1);
  // The hero, the floor and its own coin: nothing of the cave is left.
  const { bodies } = await until(page, ({ bodies }) => bodies > 1);
  expect(bodies).toBe(3);
  expect(problems).toEqual([]);
});

// The other side is in cave.pw.ts: a game with one level carries nothing of it.
test("the game carries the code of its world", () => {
  expect(scripts()).toMatch(WORLD);
});

test("the game carries the ready actors, or only its own copies of them", () => {
  const ejected = test.info().project.name.includes(".eject");
  expect(READY.test(scripts())).toBe(!ejected);
});

test("a game that ejects the ready actors plays its own ones only", async ({ page }, {
  project,
}) => {
  test.skip(!project.name.includes(".eject"));
  const src = path.join(process.env["E2E_GAMES"] ?? "", project.name, "src");
  expect(readdirSync(path.join(src, "actors"))).toHaveLength(8);
  const scene = readFileSync(path.join(src, "scenes/Level.ts"), "utf8");
  for (const actor of ["Block", "Coin", "Door", "Hero"])
    expect(scene).toContain(`import { ${actor} } from "../actors/${actor}";`);
  expect(scene).not.toMatch(/platformer-2d\/(actors|hud|player)"/);

  const files: string[] = [];
  page.on("request", (request) => void files.push(new URL(request.url()).pathname));
  await open(page);
  if (project.name.endsWith(".dev")) expect(files).toContain("/src/actors/Hero.ts");
});
