import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useHeroSubject, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { HeroProps } from "@gwenjs/platformer-2d";
import { useActorLook } from "@gwenjs/platformer-2d/looks";
import { useKeys } from "../parts/keys";

export const Hero = defineActor("hero", (props: HeroProps) => {
  const size = { w: 20, h: 40 };
  const movement = usePlatformerMovement({ ...props, intent: useKeys() });
  useBoxCollider({ ...size, group: Groups.hero });
  useActorLook("hero", useHeroSubject(movement, size), { color: "#2a9d8f" });
});
