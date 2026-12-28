import { defineCollisions } from "@gwenjs/physics2d";
import type { PhysicsGroup } from "@gwenjs/physics2d";

/**
 * What touches what in a platformer. Give one of these groups to each collider of the game.
 * `prop` is for the ordinary objects of a game, such as a crate. `ladder` touches nothing: it is a
 * place, for `useLadder`.
 */
export const Groups: Readonly<
  Record<"hero" | "enemy" | "ground" | "pickup" | "prop" | "ladder", PhysicsGroup>
> = /* @__PURE__ */ defineCollisions({
  hero: ["enemy", "ground", "pickup", "prop"],
  enemy: ["ground", "prop"],
  ground: [],
  pickup: [],
  prop: ["ground", "prop"],
  ladder: ["hero"],
});
