import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "../actors/Hero";
import { useSpy } from "../spy";

/** A game that plays alone: a tape holds the keys. */
export const Demo = defineScene("Demo", () => {
  useSpy("Demo");
  const level = {
    run: 120,
    jump: 500,
    gravity: 1200,
    hero: { at: [0, 280] },
    blocks: [{ at: [0, 320], w: 4000, h: 40 }],
  };
  usePlatformerLevel(level, { hero: Hero, block: Block });
});
