import type { ActorDefinition } from "#gwen/actor";
import type { EntityId } from "@gwenjs/schema";
import type { PlacedLevel, PlatformerLevel } from "../level-data.js";
import { usePlatformerLevel } from "../level.js";
import type { PlatformerActors } from "../level.js";
import type { Levels, Name, World } from "./data.js";
import type { DoorProps } from "./door.js";

type LevelActors<Level extends PlatformerLevel> = Parameters<typeof usePlatformerLevel<Level>>[1];
/** Who plays each part of the levels of a world. A list of any level needs its actor. */
export type WorldActors<All extends Levels = Levels> = LevelActors<
  Exclude<All[keyof All], undefined>
> & {
  readonly door: ActorDefinition<DoorProps, unknown> & {
    readonly _plugin: { readonly spawn: (props: DoorProps) => EntityId };
  };
};

/**
 * Puts a level of the world in the scene that calls it: the one that the door leads to, or the first
 * one. It is `usePlatformerLevel`, with doors. `level` is the name of the level.
 *
 * @example
 * ```ts
 * const { hero, bounds, level } = useWorldLevel(world, { hero: Hero, block: Block, door: Door });
 * ```
 */
export function useWorldLevel<All extends Levels>(
  world: World<All>,
  actors: WorldActors<All>,
): PlacedLevel & { readonly level: Name<All> };
export function useWorldLevel(
  world: World,
  { door: _door, ...actors }: PlatformerActors & Pick<WorldActors, "door">,
): PlacedLevel & { readonly level: string } {
  // Not written yet: the first level, with no door.
  const { hero = { at: [] }, blocks = [] } = world.levels[world.start] ?? {};
  return { ...usePlatformerLevel({ hero, blocks }, actors), level: world.start };
}
