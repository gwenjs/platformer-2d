import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { PlatformerMotionSettings } from "@gwenjs/platformer-2d";
import { usePath } from "../spy";
import { useTape } from "../tape";

/** Waits, runs, jumps while it runs, and stops. */
export const Hero = defineActor("hero", (props: Partial<PlatformerMotionSettings>) => {
  const intent = useTape([
    [30, 1, false],
    [60, 1, true],
    [75, 1, false],
    [150, 0, false],
  ]);
  usePlatformerMovement({ ...props, intent });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  usePath("hero");
});
