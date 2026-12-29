import { defineActor, useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { useBoxCollider } from "@gwenjs/physics2d";
import { usePatrol } from "@gwenjs/platformer-2d";
import { usePath, useSpy } from "../spy";

const Guard = defineActor("guard", () => {
  usePatrol({ from: -50, to: 50, speed: 100 });
  useBoxCollider({ w: 20, h: 40 });
  usePath("guard");
});

/** The patrol alone: no hero and no level. */
export const Patrol = defineScene("Patrol", () => {
  useSpy("Patrol");
  const guard = useActor(Guard);
  onEnter(() => void guard.spawn({ at: [0, 0] }));
});
