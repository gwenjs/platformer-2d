import type { WorldLevel } from "@gwenjs/platformer-2d/world";

/** The first level. `at` is the centre of each thing, [x, y], and a larger y is lower. */
export const meadow = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [280, 600], w: 800, h: 600 },
    { at: [400, 220], w: 120, h: 40 },
    { at: [1240, 600], w: 720, h: 600 },
  ],
  // It goes back and forth over the hole.
  platforms: [{ at: [780, 290], w: 120, h: 20, from: 740, to: 820, speed: 40 }],
  enemies: [{ at: [1200, 280], from: 1080, to: 1320, speed: 60 }],
  coins: [
    [150, 280],
    [400, 170],
    [780, 200],
  ],
} satisfies WorldLevel;
