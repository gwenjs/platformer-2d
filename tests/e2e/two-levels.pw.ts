/** Two levels and a door, with the ready actors and the keyboard: real install, real build, real Chromium. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface Seen {
  readonly level: string;
  readonly x: number;
  readonly y: number;
  readonly bodies: number;
}
declare global {
  interface Window {
    seen?: Seen;
  }
}
/** Runs the game frame by frame until `there`. */
async function until(page: Page, there: (state: Seen) => boolean): Promise<Seen> {
  let state: Seen | undefined;
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(16);
    state = await page.evaluate(() => window.seen);
    if (state && there(state)) return state;
  }
  throw new Error(`not in 300 frames: ${JSON.stringify(state)}`);
}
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
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.evaluate(() => window.seen?.level);
    })
    .toBe("cave");
  // The hero, the floor and the door.
  const cave = await until(page, ({ bodies }) => bodies === 3);
  expect(cave.x).toBe(0);
  expect(cave.y).toBeCloseTo(280, 0);

  await page.keyboard.down("ArrowRight");
  // The door begins at 180, and the hero is 20 wide.
  await until(page, ({ x }) => x > 172);
  await page.keyboard.up("ArrowRight");
  const forest = await until(page, ({ level }) => level === "forest");
  expect(forest.x).toBe(300);
  expect(forest.y).toBeCloseTo(480, 0);
  // The hero and the floor: nothing of the cave is left.
  const { bodies } = await until(page, ({ bodies }) => bodies > 1);
  expect(bodies).toBe(2);
  expect(problems).toEqual([]);
});

test("a game with one level carries nothing of the world", () => {
  const world = /PLATFORMER:WORLD_MOVE|platformer:door/;
  expect(scripts("two-levels")).toMatch(world);
  const cave = scripts("cave");
  expect(cave).toContain("platformer:coin");
  expect(cave).not.toMatch(world);
});
