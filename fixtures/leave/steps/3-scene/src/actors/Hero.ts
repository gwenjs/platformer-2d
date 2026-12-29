import { useBox } from "#gwen/visual";
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const size = { w: 20, h: 40 };
  usePlatformerMovement({ run: 120, jump: 500, gravity: 1200, intent: usePlayerIntent() });
  useBoxCollider(size);
  useBox({ ...size, color: "#8338ec" });
});
