/** The game of fixtures/cave, frame by frame: no test waits for a clock. */
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export interface Cave {
  readonly hero: { readonly x: number; readonly y: number };
  readonly camera: { readonly x: number; readonly y: number };
  /** The events of the kit, in their order. */
  readonly heard: readonly string[];
  readonly points: number;
}
declare global {
  interface Window {
    cave?: Cave;
    caveSteps?: number;
    caveTools?: {
      there(group: "ground" | "hero", x: number, y: number): boolean;
      go(scene: string): void;
      removeHero(): void;
    };
  }
}

export const now = async (page: Page) => {
  const state = await page.evaluate(() => window.cave);
  if (state === undefined) throw new Error("the level did not start");
  return state;
};
/** Runs the game frame by frame until `there`, and gives each frame. */
export async function until(page: Page, there: (state: Cave) => boolean): Promise<Cave[]> {
  const seen: Cave[] = [];
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(16);
    const state = await now(page);
    seen.push(state);
    if (there(state)) return seen;
  }
  throw new Error(`not in 300 frames: ${JSON.stringify(seen.at(-1))}`);
}
/** Opens the game, and stops its time at the first frame of its level. Gives the errors of the page. */
export async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  // Often: each turn is one frame, and the start of a game takes many of them on a dev server.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(16);
        return page.evaluate(() => window.cave !== undefined);
      },
      { intervals: [20] },
    )
    .toBe(true);
  return problems;
}
