/** The game with two levels and a door, in the browser. */
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export interface Seen {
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
export async function until(page: Page, there: (state: Seen) => boolean): Promise<Seen> {
  let state: Seen | undefined;
  for (let i = 0; i < 300; i += 1) {
    await page.clock.runFor(16);
    state = await page.evaluate(() => window.seen);
    if (state && there(state)) return state;
  }
  throw new Error(`not in 300 frames: ${JSON.stringify(state)}`);
}
/** Opens the game, and stops its clock at the first frame of the cave. */
export async function open(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.evaluate(() => window.seen?.level);
    })
    .toBe("cave");
}
/** The hero of the cave walks through the door. */
export async function toForest(page: Page): Promise<Seen> {
  await page.keyboard.down("ArrowRight");
  // The door begins at 180, and the hero is 20 wide.
  await until(page, ({ x }) => x > 172);
  await page.keyboard.up("ArrowRight");
  return until(page, ({ level }) => level === "forest");
}
