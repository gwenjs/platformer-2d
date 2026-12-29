/** Two levels and a door, with the ready actors and the keyboard: real install, real build, real Chromium. */
import { expect, test } from "@playwright/test";
import { scripts, WORLD } from "./support/scripts.js";
import { open, toForest, until } from "./support/two-levels.js";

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
