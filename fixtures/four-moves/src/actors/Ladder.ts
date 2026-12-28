import { defineActor } from "@gwenjs/core/actor";
import { useBox } from "#gwen/visual";
import { useBoxCollider, useStaticBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Ladder = defineActor("ladder", ({ w, h }: { w: number; h: number }) => {
  useStaticBody();
  useBoxCollider({ w, h, group: Groups.ladder });
  useBox({ w, h, color: "#e9c46a" });
});
