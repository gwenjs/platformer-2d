import type { ActorDefinition } from "#gwen/actor";
import { useActor } from "#gwen/actor";
import { useHook } from "#gwen/core";
import { onEnter, useScenes } from "#gwen/scene";
import { useLogger } from "@gwenjs/kit";
import type { EntityId } from "@gwenjs/schema";
import { useFall } from "../fall.js";
import { checkLevel } from "../level-checks.js";
import { levelBounds, openTop } from "../level-bounds.js";
import type { PlacedLevel, PlatformerLevel } from "../level-data.js";
import { usePlatformerLevel } from "../level.js";
import type { PlatformerActors } from "../level.js";
import { settingsOf } from "../settings.js";
import type { Levels, Name, World, WorldDoor } from "./data.js";
import type { DoorProps } from "./door.js";
import { useProgress } from "./progress.js";
import { sceneOf, useStop } from "./stop.js";
import type { MovedScene, Stop } from "./stop.js";

type LevelActors<Level extends PlatformerLevel> = Parameters<typeof usePlatformerLevel<Level>>[1];
/**
 * Who plays each part of the levels of a world. A list of any level needs its actor, and a gravity,
 * of a level or of the world, needs `gravity`.
 */
export type WorldActors<All extends Levels = Levels, Gravity extends number = number> = LevelActors<
  Exclude<All[keyof All], undefined>
> &
  ([Gravity] extends [never] ? unknown : Required<Pick<PlatformerActors, "gravity">>) & {
    readonly door: ActorDefinition<DoorProps, unknown> & {
      readonly _plugin: { readonly spawn: (props: DoorProps) => EntityId };
    };
  };

/** What {@link useWorldLevel} gives beside the level. */
export interface PlayedLevel<LevelName extends string = string> {
  /** The name of the level. */
  readonly level: LevelName;
  /** Starts the level again, from where the hero came in. What stays is there: see `keep`. */
  restart(): void;
}

/**
 * Puts a level of the world in the scene that calls it: the one that the door leads to, or the first
 * one. It is `usePlatformerLevel`, with doors. `self` is what GWEN gives to the factory of the scene.
 *
 * @example
 * ```ts
 * const { hero, cameraBounds } = useWorldLevel(world, self, { hero: Hero, block: Block, door: Door });
 * ```
 */
export function useWorldLevel<All extends Levels, Gravity extends number = never>(
  world: World<All, Gravity>,
  self: MovedScene,
  actors: WorldActors<All, Gravity>,
): PlacedLevel & PlayedLevel<Name<All>>;
export function useWorldLevel(
  world: World,
  self: MovedScene,
  cast: PlatformerActors & Pick<WorldActors, "door">,
): PlacedLevel & PlayedLevel {
  const here = useStop(world, self);
  const { door: actor, ...actors } = cast;
  const scenes = useScenes();
  const logger = useLogger();
  /** The moves of its doors that are not over. */
  const moves = new Set<Promise<unknown>>();
  const go = ({ level, place }: Stop): void => {
    const to = place === undefined ? { level } : { level, place };
    const move = scenes.replace(sceneOf(world, level), to);
    // Two heroes in one door: the navigator makes one move.
    if (moves.has(move)) return;
    moves.add(move);
    const over = (): void => void moves.delete(move);
    move.then(over, (error: unknown) => {
      over();
      logger.error(`The way to ${level} failed.`, { error });
    });
  };
  const doors = new Map<EntityId, WorldDoor>();
  const ways = world.doors.filter(({ from }) => from === here.level);
  onEnter((_params, { fresh }) => {
    if (!fresh) return;
    // Before the level: the hero is in front of the doors.
    for (const way of ways) {
      const { at, w = 40, h = 60, to, place } = way;
      const [x = 0, y = 0] = at;
      const size = { w, h, to };
      const id = door.spawn(place === undefined ? size : { ...size, place }, { at: [x, y] });
      doors.set(id, way);
    }
  });
  const door = useActor(actor);
  useHook("platformer:door", (id) => {
    const way = doors.get(id);
    if (way) go({ level: way.to, place: way.place });
  });
  const { places = {}, fall = world.fall ?? true, ...level } = here.data;
  // The line under it reads the hero: a JSON file may have none.
  if (__GWEN_DEV__) checkLevel(level, actors);
  const at = (here.place !== undefined && places[here.place]) || level.hero.at;
  const all = level.coins ?? [];
  const now = {
    ...level,
    ...settingsOf(level, world),
    coins: useProgress(world, here.level, all, () => placed.coins),
  };
  // The lists have their actors: the type of `actors` asks for them, and the check of the level too.
  const played: Pick<PlatformerLevel, "hero" | "blocks"> = { ...now, hero: { ...level.hero, at } };
  if (__GWEN_DEV__ && here.place !== undefined)
    checkLevel(played, actors, `level.places.${here.place}`);
  const placed = usePlatformerLevel(played, actors);
  // The same box, whatever the way in: with the start of the hero, and each place.
  const coins = [...all, ...Object.values(places)];
  const bounds = levelBounds({ ...level, coins });
  if (fall !== false) {
    // A door may be in a pit: the hero falls to it.
    const pits = levelBounds({ ...level, coins: [...coins, ...ways.map((way) => way.at)] });
    useFall(
      { hero: placed.hero, bounds: pits },
      fall === true ? undefined : fall,
      () => moves.size > 0,
    );
  }
  return {
    ...placed,
    bounds,
    cameraBounds: openTop(bounds),
    level: here.level,
    restart: () => go(here),
  };
}
