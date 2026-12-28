import type { PlatformerLevel } from "@gwenjs/platformer-2d";

export const cave = {
  gravity: 1200,
  hero: { at: [0, 280], jump: 600 },
  blocks: [
    { at: [200, 320], w: 600, h: 40 },
    { at: [1100, 320], w: 400, h: 40, name: "exit" },
  ],
  platforms: [{ at: [650, 310], w: 300, h: 20, from: 650, to: 750, speed: 40 }],
  enemies: [{ at: [320, 280], from: 310, to: 330, speed: 20 }],
  coins: [
    [40, 270],
    [70, 270],
  ],
} satisfies PlatformerLevel;
