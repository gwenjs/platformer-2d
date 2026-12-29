/** The games that a reader of docs/guide/your-first-platformer.md has: after its first section, and at its end. */
import path from "node:path";
import { expect, test } from "@playwright/test";
import { preview } from "vite";
import { finish, look, open } from "./support/template.js";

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

test("the game of the tutorial is played from its own level to the next one", async ({ page }) => {
  const problems = await open(page);
  const first = await look(page);
  expect([first.ground.length, first.coin.length, first.slime.length]).toEqual([3, 2, 1]);
  const heights: number[] = [];
  const meadow = await finish(page, [110, 315], {
    see: ({ hero: [hero] }) => heights.push(hero?.y ?? 280),
  });
  // The two steps lead to the two coins, and the jump of 700 goes about 170 above the first one.
  expect([meadow.coin, meadow.slime]).toEqual([[], []]);
  expect(Math.min(...heights)).toBeLessThan(50);

  await page.clock.runFor(100);
  const cave = await look(page);
  expect([cave.ground.length, cave.coin.length, cave.slime.length]).toEqual([4, 3, 1]);
  expect(problems).toEqual([]);
});
