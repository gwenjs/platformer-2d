import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement, useStomper } from "@gwenjs/platformer-2d";
import type { HeroProps } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", (props: HeroProps) => {
  const movement = usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useStomper(movement, { onHurt: () => movement.teleport(...props.at) });
});
