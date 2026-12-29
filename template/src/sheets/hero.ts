import { defineSheet } from "@gwenjs/sprite";
import hero from "../art/hero.png";

/** One picture that holds the 8 ones of the hero, on 2 lines of 4. The first one is 0. */
export const heroSheet = defineSheet({
  image: hero,
  // The size of one in the file, then its size in the game.
  frame: [20, 20],
  columns: 4,
  w: 40,
  h: 40,
  pixelated: true,
  clips: {
    idle: { frames: [0, 1], fps: 2 },
    run: { frames: [2, 3, 4, 5], fps: 10 },
    jump: { frames: [6] },
    fall: { frames: [7] },
  },
});
