/** A game that leaves the kit in four steps. After each one, it is still the same game. */
import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { box, frames, near } from "./support/screen.js";

const BLOCKS = "#5c4033";
const step = () => Number(test.info().project.name.split(".")[1] ?? 0);
/** The hero of the kit is green. The one of the game is violet. */
const heroColor = () => (step() < 2 ? "#2a9d8f" : "#8338ec");

test("only the last step takes the kit off the disk", () => {
  const { name } = test.info().project;
  const packages = path.join(process.env["E2E_GAMES"] ?? "", name, "node_modules/@gwenjs");
  expect(existsSync(path.join(packages, "physics2d"))).toBe(true);
  expect(existsSync(path.join(packages, "platformer-2d"))).toBe(step() < 4);
});

test("the hero runs, jumps on the block and stands on it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  const hero = () => box(page, heroColor());
  await expect
    .poll(
      async () => {
        await frames(page, 1);
        return (await hero()).bottom;
      },
      { intervals: [20] },
    )
    .toBeGreaterThan(0);
  await frames(page, 20);
  const start = await hero();
  // The floor is 1,200 wide, and the block stands on it.
  const floor = await box(page, BLOCKS);
  near(start.bottom, floor.bottom - 40);

  await page.keyboard.down("ArrowRight");
  await frames(page, 25);
  const ran = (await hero()).x - start.x;
  // The kit runs at 240 units per second. From the first step on, the game says 120.
  if (step() === 0) expect(ran).toBeGreaterThan(75);
  else expect(Math.abs(ran - 48)).toBeLessThan(10);
  await page.keyboard.down("Space");
  await expect
    .poll(
      async () => {
        await frames(page, 1);
        return (await hero()).x - start.x;
      },
      { intervals: [20] },
    )
    .toBeGreaterThan(150);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.up("Space");
  await frames(page, 60);
  // On the block of 40, and not on the floor.
  near((await hero()).bottom, start.bottom - 40);
  expect(problems).toEqual([]);
});
