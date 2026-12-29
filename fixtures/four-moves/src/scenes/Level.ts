import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel, useScore } from "@gwenjs/platformer-2d";
import { Block, Coin } from "@gwenjs/platformer-2d/actors";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { Hero } from "../actors/Hero";
import { Ladder } from "../actors/Ladder";
import { tower } from "../levels/tower";

export const Level = defineScene("Level", () => {
  useScore({ coin: 10 });
  const ladders = useActor(Ladder);
  // Its top is one hero higher than the last block.
  onEnter(() => void ladders.spawn({ w: 30, h: 240 }, { at: [1170, -200] }));
  const { hero, cameraBounds } = usePlatformerLevel(tower, {
    hero: Hero,
    block: Block,
    coin: Coin,
    score: ScoreText,
  });
  const camera = use2DCamera({ bounds: cameraBounds });
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
