import { use2DCamera } from "@gwenjs/camera2d";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin, Door, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useWorldLevel } from "@gwenjs/platformer-2d/world";
import { useHudText } from "@gwenjs/renderer-html/hud";
import { looks } from "../looks";
import { sounds } from "../sounds";
import { world } from "../world";
import "../style.css";

/** This scene plays all the levels of the world, one at a time. */
export const Level = defineScene("Level", (self) => {
  usePlatformerLooks(looks);
  usePlatformerSounds(sounds);
  // `self` says which level the door leads to. Then, who plays each thing of a level: here, the
  // ready actors of the kit.
  const { hero, bounds } = useWorldLevel(world, self, {
    hero: Hero,
    block: Block,
    platform: Platform,
    enemy: Enemy,
    coin: Coin,
    door: Door,
    score: ScoreText,
  });
  useHudText("keys", "top-right").set("Arrows: run\nSpace: jump");

  const camera = use2DCamera({ bounds });
  onEnter(() => camera.follow(hero.entityId));
});
