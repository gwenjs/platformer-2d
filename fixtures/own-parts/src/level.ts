import type { PlatformerLevel } from "@gwenjs/platformer-2d";

/** The top of the floor is at y = 300. */
export const level = {
  run: 120,
  jump: 500,
  gravity: 1200,
  hero: { at: [0, 280] },
  blocks: [{ at: [1000, 320], w: 4000, h: 40 }],
  coins: [[60, 280]],
} satisfies PlatformerLevel;
