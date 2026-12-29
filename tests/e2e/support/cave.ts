/** The game of fixtures/cave, frame by frame: no test waits for a clock. */
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export interface Cave {
  /** The entity of the hero: another level has another one. */
  readonly id: string;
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
/** Runs the game until the first frame of a level that is not the one of `before`. */
export async function started(page: Page, before?: string): Promise<void> {
  // Often: each turn is one frame, and the start of a game takes many of them on a dev server.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(16);
        const id = await page.evaluate(() => window.cave?.id);
        return id !== undefined && id !== before;
      },
      { intervals: [20] },
    )
    .toBe(true);
}
/** Goes to another scene, and stops at its first frame. */
export async function go(page: Page, scene: "Attic" | "Boxes"): Promise<void> {
  const { id } = await now(page);
  await page.evaluate((name) => window.caveTools?.go(name), scene);
  await started(page, id);
}
/** Opens the game with its time stopped. Gives the errors of the page. */
export async function load(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  return problems;
}
/** Opens the game, and stops its time at the first frame of its level. Gives the errors of the page. */
export async function open(page: Page): Promise<string[]> {
  const problems = await load(page);
  await started(page);
  return problems;
}

/** The colour of the screen at some places of the world, as `#rrggbb`. */
export async function colors(page: Page, places: readonly (readonly [x: number, y: number])[]) {
  const { camera } = await now(page);
  const picture = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ picture, places, camera }) => {
      const blob = await (await fetch(`data:image/png;base64,${picture}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      if (context === null) throw new Error("no 2d context");
      context.drawImage(bitmap, 0, 0);
      return places.map(([x, y]) => {
        const left = Math.round(x - camera.x + bitmap.width / 2);
        const top = Math.round(y - camera.y + bitmap.height / 2);
        const [red = 0, green = 0, blue = 0] = context.getImageData(left, top, 1, 1).data;
        return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
      });
    },
    { picture, places, camera },
  );
}
/** The shirt of the hero has one colour for each picture of `hero.png`. */
const SHIRTS = new Map([
  ["#143cc8", "idle"],
  ["#1450c8", "idle"],
  ["#1464c8", "run"],
  ["#1478c8", "run"],
  ["#148cc8", "run"],
  ["#14a0c8", "run"],
  ["#14b4c8", "jump"],
  ["#14c8c8", "fall"],
]);
/**
 * What the screen shows of the hero: its state, by its shirt, and its side, by its black eye. It looks
 * for them around the body: between two steps, a picture is drawn on the way to the place of the body.
 */
export async function heroLook(page: Page) {
  const { hero } = await now(page);
  const places: [x: number, y: number][] = [];
  for (let x = -30; x <= 30; x += 2)
    for (let y = -36; y <= 36; y += 2) places.push([hero.x + x, hero.y + y]);
  const seen = await colors(page, places);
  const shirt = seen.find((color) => SHIRTS.has(color)) ?? "none";
  /** The middle of this colour, from left to right. */
  const middle = (color: string) => {
    const found = places.filter((_, i) => seen[i] === color);
    return found.reduce((sum, [x]) => sum + x, 0) / found.length;
  };
  return {
    shirt,
    state: SHIRTS.get(shirt),
    facing: Math.sign(middle("#000000") - middle(shirt)),
  };
}
