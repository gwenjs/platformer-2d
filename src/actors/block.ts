import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { BlockProps } from "../level-data.js";

/** What does not move: a floor, a wall. One actor plays many boxes. */
export const Block = /* @__PURE__ */ defineActor("platformer:block", ({ boxes }: BlockProps) => {
  for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
});
