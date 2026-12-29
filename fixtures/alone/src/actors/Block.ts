import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";
import type { BlockProps } from "@gwenjs/platformer-2d";

/** The blocks of the kit draw: this game has no renderer, so it has its own. */
export const Block = defineActor("block", ({ boxes }: BlockProps) => {
  for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
});
