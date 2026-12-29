import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { usePlatformerLevel, usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin } from "@gwenjs/platformer-2d/actors";
import { Crate } from "../actors/Crate";
import { Hero } from "../actors/Hero";
import { level } from "../level";
import { useCamera } from "../parts/camera";
import { useSounds } from "../parts/sounds";

export const Level = defineScene("Level", () => {
  const { hero, bounds } = usePlatformerLevel(level, { hero: Hero, block: Block, coin: Coin });
  usePlatformerSounds(useSounds());
  useCamera(hero, bounds);
  const crate = useActor(Crate);
  onEnter(() => void crate.spawn({ at: [-100, 279] }));
});
