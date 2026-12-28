import type { ActorDefinition } from "#gwen/actor";
import type {
  BlockProps,
  EnemyProps,
  HeroProps,
  PlatformerLevel,
  PlatformProps,
} from "./level-data.js";

type Takes<Props> = ActorDefinition<Props, unknown>;

/** Who plays each part of a level: the actors of the kit, or your own. */
export interface PlatformerActors {
  readonly hero: Takes<HeroProps>;
  /** It plays all the blocks with no name at once, then each block with a name. */
  readonly block: Takes<BlockProps>;
  readonly platform?: Takes<PlatformProps>;
  readonly enemy?: Takes<EnemyProps>;
  readonly coin?: Takes<void>;
  /** Made once with the level: a text on the screen, for example. */
  readonly score?: Takes<void>;
}

/**
 * Puts a level in the scene that calls it. Call it in a `defineScene` factory, beside your own code.
 *
 * @example
 * ```ts
 * usePlatformerLevel(cave, { hero: Hero, block: Block, enemy: Slime });
 * ```
 */
export function usePlatformerLevel<Level extends PlatformerLevel>(
  _level: Level,
  _actors: PlatformerActors,
): void {}
