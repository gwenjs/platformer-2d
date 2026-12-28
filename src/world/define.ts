import type { Levels, World, WorldOf } from "./data.js";

/**
 * Describes a game with many levels: where it starts, its levels and the doors between them. A name
 * that is not there is a type error.
 *
 * @example
 * ```ts
 * export const world = defineWorld({
 *   start: "cave",
 *   levels: { cave, forest },
 *   doors: [{ from: "cave", at: [600, 280], to: "forest", place: "gate" }],
 * });
 * ```
 */
export function defineWorld<const All extends Levels, const Start extends string>(
  world: { readonly start: Start } & WorldOf<All, Start>,
): World<All>;
export function defineWorld(world: World): World {
  return world;
}
