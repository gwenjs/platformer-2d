/** A game that is known by its screen only: where each colour is. */
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export const frames = async (page: Page, count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) await page.clock.runFor(16);
};
/** Where the screen shows this colour. */
export async function box(page: Page, color: string) {
  const picture = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ picture, color }) => {
      const blob = await (await fetch(`data:image/png;base64,${picture}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d");
      if (context === null) throw new Error("no 2d context");
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      const wanted = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
      const seen = { left: width, right: 0, top: height, bottom: 0 };
      for (let i = 0; i < data.length; i += 4) {
        if (wanted.some((part, at) => data[i + at] !== part)) continue;
        const x = (i / 4) % width;
        const y = Math.floor(i / 4 / width);
        seen.left = Math.min(seen.left, x);
        seen.right = Math.max(seen.right, x + 1);
        seen.top = Math.min(seen.top, y);
        seen.bottom = Math.max(seen.bottom, y + 1);
      }
      return { ...seen, x: (seen.left + seen.right) / 2, middle: width / 2 };
    },
    { picture, color },
  );
}
/**
 * Where the middle of the view is, on one axis: on the hero, but `size` units of the world, what the
 * screen shows, stay between the two ends of the level. A level that is smaller is in the middle.
 */
export function middleOfView(hero: number, [from, to]: readonly [number, number], size: number) {
  if (to - from <= size) return (from + to) / 2;
  return Math.max(from + size / 2, Math.min(to - size / 2, hero));
}
/** The same place, but for the pixel that a border covers in part. */
export const near = (place: number, other: number) =>
  expect(Math.abs(place - other)).toBeLessThan(3);
