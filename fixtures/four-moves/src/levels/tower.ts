import type { PlatformerLevel } from "@gwenjs/platformer-2d";

/** A part to play with each move: a high ledge, a wide gap, a wall, then a ladder. */
export const tower = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [60, 320], w: 320, h: 40 },
    { at: [385, 120], w: 230, h: 20 },
    { at: [880, 120], w: 240, h: 20 },
    { at: [1100, 25], w: 200, h: 210 },
    { at: [1290, -270], w: 200, h: 20 },
  ],
  coins: [
    [400, 85],
    [860, 85],
    [1100, -105],
    [1300, -305],
  ],
} satisfies PlatformerLevel;
