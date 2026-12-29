import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";

export const Level = defineScene("Level", () => {
  const block = useActor(Block);
  const hero = useActor(Hero);
  onEnter(() => {
    block.spawn({ w: 1200, h: 40 }, { at: [0, 320] });
    block.spawn({ w: 40, h: 40 }, { at: [160, 280] });
    block.spawn({ w: 40, h: 10 }, { at: [-60, 295] });
    hero.spawn({ at: [0, 280] });
  });
});
