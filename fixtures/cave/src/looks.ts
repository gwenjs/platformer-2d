import type { PlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { defineSheet, image, sprite } from "@gwenjs/sprite";
import brick from "./art/brick.png";
import disc from "./art/coin.png";
import hero from "./art/hero.png";
import slime from "./art/slime.png";

const knight = defineSheet({
  image: hero,
  frame: [20, 20],
  columns: 4,
  w: 40,
  h: 40,
  pixelated: true,
  clips: {
    idle: { frames: [0, 1], fps: 2 },
    run: { frames: [2, 3, 4, 5], fps: 12 },
    jump: { frames: [6] },
    fall: { frames: [7] },
  },
});
const coin = defineSheet({
  image: disc,
  frame: [15, 15],
  columns: 4,
  w: 30,
  h: 30,
  pixelated: true,
  clips: { idle: { frames: [0, 1, 2, 3], fps: 8 } },
});

/** The platform has none: it stays a box. */
export const looks: PlatformerLooks = {
  hero: sprite(knight),
  enemy: image(slime, { pixelated: true }),
  coin: sprite(coin),
  block: image(brick, { repeat: [20, 20], pixelated: true }),
};
