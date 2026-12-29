import { defineActor } from "@gwenjs/core/actor";
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import type { BlockProps, HeroProps } from "@gwenjs/platformer-2d";
import { usePath, useSpy } from "../spy";

const Hero = defineActor("mark", (_props: HeroProps) => usePath("hero"));
const Block = defineActor("sign", ({ name = "floor" }: BlockProps) => usePath(name));

/** The level alone: it places the actors of the game, that have no body and nothing of the kit. */
export const Level = defineScene("Level", () => {
  useSpy("Level");
  const level = {
    hero: { at: [10, 20] },
    blocks: [{ name: "wall", at: [300, 100], w: 200, h: 40 }],
  };
  usePlatformerLevel(level, { hero: Hero, block: Block });
});
