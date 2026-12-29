/** The games that a reader of docs/guide/your-first-platformer.md has: after its first section, and at its end. */
import path from "node:path";
import { expect, test } from "@playwright/test";
import { preview } from "vite";
import { finish, look, open } from "./support/template.js";
import type { Seen } from "./support/template.js";

const score = '[data-gwen-hud="score"]';

test("the level of the first section is played with the jump of the kit", async ({ page }) => {
  const root = path.join(process.env["E2E_GAMES"] ?? "", "template.tutorial-1");
  const server = await preview({
    root,
    configFile: false,
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    const problems = await open(page, server.resolvedUrls?.local[0]);
    const first = await look(page);
    expect([first.ground.length, first.coin.length, first.slime.length]).toEqual([3, 2, 0]);
    const meadow = await finish(page, [150, 340]);
    expect(meadow.coin).toEqual([]);
    expect(problems).toEqual([]);
  } finally {
    await server.close();
  }
});

test("the game of the tutorial is played through its three levels", async ({ page }) => {
  const problems = await open(page);
  const first = await look(page);
  expect([first.ground.length, first.coin.length]).toEqual([3, 2]);
  expect([first.slime.length, first.bat.length]).toEqual([0, 1]);

  // One jump makes the bat red, and the next one beats it.
  const lives: (number | undefined)[] = [];
  const heights: number[] = [];
  const see = ({ hero: [hero], bat: [bat] }: Seen) => {
    heights.push(hero?.y ?? 280);
    if (lives.at(-1) !== bat?.frame || lives.length === 0) lives.push(bat?.frame);
  };
  const meadow = await finish(page, [110, 315], { see });
  expect(lives.slice(-3)).toEqual([0, 1, undefined]);
  // The two steps lead to the two coins, and the jump of 700 goes about 170 above the first one.
  expect(meadow.coin).toEqual([]);
  expect(Math.min(...heights)).toBeLessThan(50);

  await page.clock.runFor(100);
  const tower = await look(page);
  expect([tower.ground.length, tower.coin.length, tower.bat.length]).toEqual([4, 2, 0]);
  const top = await finish(page, [300, 540, 780]);
  expect(top.hero[0]?.y).toBeLessThan(60);
  expect(top.coin).toEqual([]);
  await page.clock.runFor(100);
  await expect(page.locator(score)).toHaveText("SCORE 4");

  const cave = await look(page);
  expect([cave.ground.length, cave.coin.length, cave.bat.length]).toEqual([4, 3, 1]);
  expect(problems).toEqual([]);
});
