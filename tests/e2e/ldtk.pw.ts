/** Two levels drawn in LDtk, with the ready actors and the keyboard: real install, real build, real Chromium. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface Seen {
  readonly level: string;
  readonly hero: readonly [number, number];
  readonly camera: number;
  readonly enemies: readonly number[];
  readonly coins: number;
}
declare global {
  interface Window {
    drawn?: Seen;
  }
}
/** Runs the game frame by frame until `there`. */
async function until(page: Page, there: (state: Seen) => boolean): Promise<Seen> {
  let state: Seen | undefined;
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(16);
    state = await page.evaluate(() => window.drawn);
    if (state && there(state)) return state;
  }
  throw new Error(`not in 300 frames: ${JSON.stringify(state)}`);
}

test("the blocks, the coins, the enemies and the places of two levels play", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.evaluate(() => window.drawn?.level);
    })
    .toBe("Cave");
  // Twice what LDtk shows: the hero stands on the drawn floor, at 208, and is 40 high.
  const start = await until(page, ({ hero }) => Math.abs(hero[1] - 396) < 0.5);
  expect(start.hero[0]).toBe(368);
  expect(start.coins).toBe(0);
  expect(start.enemies).toHaveLength(3);

  await page.keyboard.down("ArrowRight");
  await until(page, ({ coins }) => coins === 1);
  const arrived = await until(page, ({ level }) => level === "Bottom");
  await page.keyboard.up("ArrowRight");
  expect(arrived.hero[0]).toBeCloseTo(400, -1);
  // The enemy of this level goes to its point, at its left, then comes back.
  const [first = 0] = (await until(page, ({ enemies }) => enemies.length === 1)).enemies;
  expect(first).toBeLessThanOrEqual(624);
  const [left = 0] = (await until(page, ({ enemies: [x = 0] }) => x < 540)).enemies;
  await until(page, ({ enemies: [x = 0] }) => x > left + 20);
  expect(problems).toEqual([]);
});

test("the game carries its two levels, and nothing of the importer", () => {
  const folder = path.join(process.env["E2E_GAMES"] ?? "", "ldtk/dist");
  const code = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(folder, file), "utf8"))
    .join("\n");
  // The names of the places, that the game reads.
  expect(code).toMatch(/\bout:/);
  expect(code).toMatch(/\bgate:/);
  expect(code).not.toMatch(/intGrid|__identifier|patrol\b|LDTK_INVALID|node:fs/);
});
