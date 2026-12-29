import { defineActor, useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Hero } from "../actors/Hero";
import { useSpy } from "../spy";

/** A floor of the game itself, that knows nothing of the kit. */
const Floor = defineActor("floor", () => {
  useBoxCollider({ w: 4000, h: 40 });
});

/** The movement alone: no level of the kit. */
export const Movement = defineScene("Movement", () => {
  useSpy("Movement");
  const floor = useActor(Floor);
  const hero = useActor(Hero);
  onEnter(() => {
    floor.spawn({ at: [0, 320] });
    hero.spawn({ at: [0, 280], run: 120, jump: 500, gravity: 1200 }, { at: [0, 280] });
  });
});
