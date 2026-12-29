import { defineSheet } from "@gwenjs/sprite";
import hero from "../art/hero.png";

/** `hero.png` holds 8 small pictures, on 2 lines of 4. The first one has the number 0. */
export const heroSheet = defineSheet({
  image: hero,
  // The size of one small picture in the file, and how many a line has.
  frame: [20, 20],
  columns: 4,
  // Its size in the game.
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
