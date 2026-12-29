import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";
import { Spy } from "../spy";

/** The first level with no picture. */
export const Boxes = defineScene("Boxes", () => {
  const actors = { hero: Hero, block: Block, platform: Platform, enemy: Enemy, coin: Coin };
  const { hero, cameraBounds } = usePlatformerLevel(cave, actors);
  const camera = use2DCamera({ bounds: cameraBounds });
  useSystem(Spy(hero));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
