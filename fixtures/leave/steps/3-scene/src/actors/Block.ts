import { useBox } from "#gwen/visual";
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";

export const Block = defineActor("block", (size: { w: number; h: number }) => {
  useBoxCollider(size);
  useBox({ ...size, color: "#5c4033" });
});
