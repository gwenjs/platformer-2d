import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { useGravity } from "@gwenjs/physics2d";
import { usePlatformerLevel, usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin } from "@gwenjs/platformer-2d/actors";
import { Crate } from "../actors/Crate";
import { Hero } from "../actors/Hero";
import { useExit } from "../exit";
import { level } from "../level";
import { useCamera } from "../parts/camera";
import { useSounds } from "../parts/sounds";

export const Level = defineScene("Level", () => {
  const { hero, bounds } = usePlatformerLevel(level, {
    hero: Hero,
    block: Block,
    coin: Coin,
    gravity: useGravity,
  });
  usePlatformerSounds(useSounds());
  useCamera(hero, bounds);
  useExit();
  const crate = useActor(Crate);
  onEnter(() => void crate.spawn({ at: [900, -1] }));
});
