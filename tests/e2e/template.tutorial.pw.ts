/** The game that a reader of docs/guide/your-first-platformer.md has at the end of the page. */
import { expect, test } from "@playwright/test";
import { finish, look, open } from "./support/template.js";

test("the game of the tutorial is played from its own level to the next one", async ({ page }) => {
  const problems = await open(page);
  const first = await look(page);
  expect([first.ground.length, first.coin.length, first.slime.length]).toEqual([3, 2, 1]);
  const heights: number[] = [];
  const meadow = await finish(page, [110, 315], {
    see: ({ hero: [hero] }) => heights.push(hero?.y ?? 280),
  });
  // The two steps lead to the two coins, and the jump of 700 goes 160 above the first one.
  expect([meadow.coin, meadow.slime]).toEqual([[], []]);
  expect(Math.min(...heights)).toBeLessThan(50);

  await page.clock.runFor(100);
  const cave = await look(page);
  expect([cave.ground.length, cave.coin.length, cave.slime.length]).toEqual([4, 3, 1]);
  expect(problems).toEqual([]);
});
