import type { WorldLevel } from "@gwenjs/platformer-2d/world";

/** The second level: the door of the meadow leads here. */
export const cave = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [140, 600], w: 520, h: 600 },
    { at: [560, 560], w: 160, h: 680 },
    { at: [840, 520], w: 240, h: 760 },
    { at: [1300, 600], w: 480, h: 600 },
  ],
  enemies: [{ at: [1200, 280], from: 1120, to: 1360, speed: 60 }],
  coins: [
    [560, 180],
    [840, 100],
    [1400, 280],
  ],
} satisfies WorldLevel;
