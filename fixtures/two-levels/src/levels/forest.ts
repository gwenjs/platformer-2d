import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const forest = {
  hero: { at: [0, 480] },
  places: { gate: [300, 480] },
  coins: [[350, 480]],
  blocks: [{ at: [250, 520], w: 700, h: 40 }],
} satisfies WorldLevel;
