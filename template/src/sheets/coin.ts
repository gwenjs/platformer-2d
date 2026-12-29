import { defineSheet } from "@gwenjs/sprite";
import coin from "../art/coin.png";

export const coinSheet = defineSheet({
  image: coin,
  frame: [15, 15],
  columns: 4,
  w: 30,
  h: 30,
  pixelated: true,
  clips: {
    idle: { frames: [0, 1, 2, 3], fps: 8 },
  },
});
