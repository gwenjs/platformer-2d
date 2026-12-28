import { useHook } from "@gwenjs/core";
import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { Crate } from "../actors/Crate";
import { Floor } from "../actors/Floor";
import { Hero } from "../actors/Hero";

declare global {
  interface Window {
    hero?: { x: number; y: number; grounded: boolean };
    jumps?: string[];
  }
}

/** The top of the floor is at y = 300. */
export const Level = defineScene("Level", () => {
  const floor = useActor(Floor);
  const crate = useActor(Crate);
  const hero = useActor(Hero);
  window.jumps = [];
  useHook("platformer:jump", (_hero, kind) => void window.jumps?.push(kind));
  onEnter(() => {
    floor.spawn({ at: [0, 320] });
    crate.spawn({ at: [100, 279] });
    hero.spawn({ at: [0, 279] });
  });
});
