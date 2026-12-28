import { checkWorld } from "./checks.js";
import type { Checked, World, Written } from "./data.js";

/**
 * Describes a game with many levels: where it starts, its levels and the doors between them. A wrong
 * name is a type error, when TypeScript knows the names. In a JSON file, it is an error in dev.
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
export function defineWorld<const Given extends Written>(
  world: Checked<Given>,
): World<Given["levels"]>;
export function defineWorld(world: unknown): unknown {
  if (__GWEN_DEV__) checkWorld(world);
  return world;
}
