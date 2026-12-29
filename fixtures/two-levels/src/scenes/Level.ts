import { use2DCamera } from "@gwenjs/camera2d";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { Block, Coin, Door } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useStore } from "@gwenjs/core/store";
import { Progress, useWorldLevel } from "@gwenjs/platformer-2d/world";
import { Spy } from "../spy";
import { world } from "../world";

export const Level = defineScene("Level", (self) => {
  const progress = useStore(Progress);
  let entered = 0;
  onEnter(() => void (entered = progress.points));
  const { hero, cameraBounds, level } = useWorldLevel(world, self, {
    hero: Hero,
    block: Block,
    coin: Coin,
    door: Door,
  });
  const camera = use2DCamera({ bounds: cameraBounds });
  useSystem(Spy({ hero, level, entered: () => entered }));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
