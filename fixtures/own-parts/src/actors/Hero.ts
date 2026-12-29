import { useBox } from "#gwen/visual";
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { HeroProps } from "@gwenjs/platformer-2d";
import { useKeys } from "../parts/keys";

export const Hero = defineActor("hero", (props: HeroProps) => {
  const size = { w: 20, h: 40 };
  usePlatformerMovement({ ...props, intent: useKeys() });
  useBoxCollider({ ...size, group: Groups.hero });
  useBox({ ...size, color: "#2a9d8f" });
});
