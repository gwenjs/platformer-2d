/** Two levels and a door, with the ready actors and the keyboard: real install, real build, real Chromium. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { open, toForest, until } from "./support/two-levels.js";

/** Every script that the build of a game writes. */
function scripts(game: string): string {
  const folder = path.join(process.env["E2E_GAMES"] ?? "", game, "dist");
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(folder, file), "utf8"))
    .join("\n");
}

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

test("a game with one level carries nothing of the world", () => {
  const world = /PLATFORMER:WORLD_MOVE|platformer:door/;
  expect(scripts("two-levels")).toMatch(world);
  const cave = scripts("cave");
  expect(cave).toContain("platformer:coin");
  expect(cave).not.toMatch(world);
});
