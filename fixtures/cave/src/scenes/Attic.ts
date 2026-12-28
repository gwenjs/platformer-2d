import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { attic, loft } from "../levels/attic";
import { Spy } from "../spy";

export const Attic = defineScene("Attic", () => {
  const { hero, bounds } = usePlatformerLevel(attic, { hero: Hero, block: Block });
  usePlatformerLevel(loft, { hero: Hero, block: Block });
  const camera = use2DCamera({ bounds });
  useSystem(Spy(hero));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
