import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";
import { looks } from "../looks";
import { Spy } from "../spy";

export const Level = defineScene("Level", () => {
  usePlatformerLooks(looks);
  const { hero, cameraBounds } = usePlatformerLevel(cave, {
    hero: Hero,
    block: Block,
    platform: Platform,
    enemy: Enemy,
    coin: Coin,
    score: ScoreText,
  });
  const camera = use2DCamera({ bounds: cameraBounds });
  useSystem(Spy(hero));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
