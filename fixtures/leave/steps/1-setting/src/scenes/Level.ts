import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

const level = {
  run: 120,
  jump: 500,
  gravity: 1200,
  hero: { at: [0, 280] },
  blocks: [
    { at: [0, 320], w: 1200, h: 40 },
    { at: [160, 280], w: 40, h: 40 },
    { at: [-60, 295], w: 40, h: 10 },
  ],
};

export const Level = defineScene("Level", () => {
  usePlatformerLevel(level, { hero: Hero, block: Block });
});
