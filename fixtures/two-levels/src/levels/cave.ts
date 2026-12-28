import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const cave = {
  hero: { at: [0, 280] },
  coins: [[80, 280]],
  blocks: [{ at: [150, 320], w: 500, h: 40 }],
} satisfies WorldLevel;
