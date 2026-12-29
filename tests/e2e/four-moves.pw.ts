/** The four moves of the kit with the keyboard, in one level with a part for each, in real Chromium. */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface Moves {
  /** The centre of the hero, 20 by 40. */
  readonly x: number;
  readonly y: number;
  readonly grounded: boolean;
  readonly active: readonly string[];
  readonly jumps: readonly string[];
  readonly camera: { readonly x: number; readonly y: number };
}
declare global {
  interface Window {
    moves?: Moves;
  }
}
const VIEW = { width: 640, height: 400 };

/** The game, one frame at a time. */
function player(page: Page) {
  const seen: Moves[] = [];
  const frame = async (): Promise<Moves> => {
    await page.clock.runFor(16);
    const state = await page.evaluate(() => window.moves);
    if (state === undefined) throw new Error("the level did not start");
    seen.push(state);
    return state;
  };
  /** One step of the game, or two: it makes 60 a second, so one frame of 16 ms in 25 only draws. */
  const step = async (): Promise<Moves> => {
    await frame();
    return frame();
  };
  /** Runs until `there`. Gives the frames of this part only. */
  const until = async (there: (state: Moves, before: Moves) => boolean): Promise<Moves[]> => {
    const part: Moves[] = [];
    let before = seen.at(-1) ?? (await frame());
    for (let i = 0; i < 300; i += 1) {
      const state = await frame();
      part.push(state);
      if (there(state, before)) return part;
      before = state;
    }
    throw new Error(`not in 300 frames: ${JSON.stringify(before)}`);
  };
  return { seen, frame, step, until };
}
const falls = (state: Moves, before: Moves): boolean => state.y > before.y;
const stands =
  (y: number) =>
  (state: Moves): boolean =>
    state.grounded && Math.abs(state.y - y) < 1;
const on = (move: string, part: readonly Moves[]) =>
  part.filter(({ active }) => active.includes(move));

test("the four moves are played with the keyboard, in one level", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.setViewportSize(VIEW);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.evaluate(() => window.moves?.grounded);
    })
    .toBe(true);
  const { seen, frame, step, until } = player(page);
  const { keyboard } = page;
  const score = page.locator('[data-gwen-hud="score"]');
  const jumps = () => seen.at(-1)?.jumps;

  // The ledge is 190 units up. A jump is 120 high: a second one, in the air.
  await keyboard.down("ArrowRight");
  await until(({ x }) => x > 100);
  await keyboard.down("Space");
  await until(falls);
  await keyboard.up("Space");
  await step();
  await keyboard.down("Space");
  await until(stands(90));
  await keyboard.up("Space");
  expect(jumps()).toEqual(["ground", "air"]);

  // The gap is 260 wide. A jump is 192 long: a dash at its top.
  await until(({ x }) => x > 480);
  await expect(score).toHaveText("SCORE 10");
  await keyboard.down("Space");
  await until(falls);
  await keyboard.press("KeyX");
  const dash = on("dash", await until(stands(90)));
  await keyboard.up("Space");
  expect(new Set(dash.map(({ y }) => y)).size).toBe(1);
  expect((dash.at(-1)?.x ?? 0) - (dash[0]?.x ?? 0)).toBeGreaterThan(80);
  expect(jumps()).toEqual(["ground", "air", "ground"]);

  // The wall is 190 high too: slow down along it, then a jump from it.
  await until(({ x }) => x > 989);
  await expect(score).toHaveText("SCORE 20");
  await keyboard.down("Space");
  await until(({ active }) => active.includes("slide"));
  await keyboard.up("Space");
  const from = seen.at(-1)?.y ?? 0;
  for (let i = 0; i < 15; i += 1) await frame();
  // 80 units per second for 0.24 seconds. A free fall goes 43 units.
  expect((seen.at(-1)?.y ?? 0) - from).toBeLessThan(21);
  await keyboard.down("Space");
  const wall = await until(stands(-100));
  await keyboard.up("Space");
  expect(Math.min(...wall.map(({ x }) => x))).toBeLessThan(960);
  expect(jumps()).toEqual(["ground", "air", "ground", "ground", "air"]);

  // The ladder: up, a stop with no key, then the last block at its top.
  await until(({ x }) => x > 1160);
  await expect(score).toHaveText("SCORE 30");
  await keyboard.up("ArrowRight");
  await keyboard.down("ArrowUp");
  await until(({ y }) => y < -200);
  await keyboard.up("ArrowUp");
  await step();
  const hung = seen.at(-1);
  for (let i = 0; i < 15; i += 1) await frame();
  expect(seen.at(-1)).toMatchObject({ y: hung?.y, active: ["ladder"] });
  await keyboard.down("ArrowUp");
  await until(({ y }) => y < -300);
  // The key is still down: the hero goes up 20 units more, and stops over the last block.
  for (let i = 0; i < 15; i += 1) await frame();
  const top = seen.at(-1);
  for (let i = 0; i < 15; i += 1) await frame();
  expect(seen.at(-1)).toMatchObject({ y: top?.y, active: ["ladder"] });
  await keyboard.up("ArrowUp");
  await keyboard.down("ArrowRight");
  await until(stands(-300));
  await until(({ x }) => x > 1300);
  await expect(score).toHaveText("SCORE 40");
  // No key of the ladder made a jump.
  expect(jumps()).toHaveLength(5);

  // The hero never left the screen, and the camera went with it.
  for (const { x, y, camera } of seen) {
    expect(Math.abs(x - camera.x)).toBeLessThan(VIEW.width / 2);
    expect(Math.abs(y - camera.y)).toBeLessThan(VIEW.height / 2);
  }
  expect((seen.at(-1)?.camera.x ?? 0) - (seen[0]?.camera.x ?? 0)).toBeGreaterThan(500);
  expect(problems).toEqual([]);
});
