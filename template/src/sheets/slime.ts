import { defineSheet } from "@gwenjs/sprite";
import slime from "../art/slime.png";

export const slimeSheet = defineSheet({
  image: slime,
  frame: [20, 20],
  columns: 2,
  w: 40,
  h: 40,
  pixelated: true,
  clips: {
    walk: { frames: [0, 1], fps: 3 },
  },
});
