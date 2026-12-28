import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useStaticBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Floor = defineActor("floor", () => {
  useStaticBody();
  useBoxCollider({ w: 1000, h: 40, group: Groups.ground });
});
