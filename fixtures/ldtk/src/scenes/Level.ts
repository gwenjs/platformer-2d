import { use2DCamera } from "@gwenjs/camera2d";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { Block, Coin, Door, Enemy } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useWorldLevel } from "@gwenjs/platformer-2d/world";
import { Spy } from "../spy";
import { world } from "../world";

export const Level = defineScene("Level", (self) => {
  const { hero, cameraBounds, level } = useWorldLevel(world, self, {
    hero: Hero,
    block: Block,
    coin: Coin,
    door: Door,
    enemy: Enemy,
  });
  const camera = use2DCamera({ bounds: cameraBounds });
  useSystem(Spy({ hero, level }));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
