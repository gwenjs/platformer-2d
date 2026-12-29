import { useBox } from "#gwen/visual";
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody({ fixedRotation: true });
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
  useBox({ w: 40, h: 40, color: "#e76f51" });
});
