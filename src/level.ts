import type { ActorDefinition } from "#gwen/actor";
import { useActor } from "#gwen/actor";
import { onEnter } from "#gwen/scene";
import { GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import type { EntityId, SpawnPlace } from "@gwenjs/schema";
import { PlatformerError } from "./errors.js";
import { useHotLevel } from "./hot.js";
import { levelBounds } from "./level-bounds.js";
import { checkLevel } from "./level-checks.js";
import type {
  BlockProps,
  EnemyProps,
  HeroProps,
  PlacedLevel,
  PlatformerLevel,
  PlatformProps,
  RespawnPointProps,
} from "./level-data.js";
import type { PlatformerMotionSettings } from "./motion.js";
import { useRespawns } from "./respawn.js";

/**
 * An actor that takes these props, whatever it returns. The second part refuses an actor that wants
 * more than them: a method alone does not check it.
 */
type Takes<Props> = ActorDefinition<Props, unknown> & {
  readonly _plugin: { readonly spawn: (props: Props) => EntityId };
};

/** Who plays each part of a level: the actors of the kit, or your own. */
export interface PlatformerActors {
  readonly hero: Takes<HeroProps>;
  /** It plays all the blocks with no name at once, then each block with a name. */
  readonly block: Takes<BlockProps>;
  readonly platform?: Takes<PlatformProps>;
  readonly enemy?: Takes<EnemyProps>;
  readonly coin?: Takes<void>;
  readonly respawn?: Takes<RespawnPointProps>;
  /** Made once with the level: a text on the screen, for example. */
  readonly score?: Takes<void>;
  /**
   * What gives the gravity of the level to every dynamic body: `useGravity` of `@gwenjs/physics2d`.
   * A game that does not give it does not ship it.
   */
  readonly gravity?: (options: { readonly y: number }) => unknown;
}

/** What plays each list, and the gravity. */
interface Players {
  readonly platforms: "platform";
  readonly enemies: "enemy";
  readonly coins: "coin";
  readonly respawns: "respawn";
  readonly gravity: "gravity";
}
/**
 * What a list holds, or the gravity, in each level that `Level` may be: `keyof` alone keeps the
 * common ones.
 */
type ListOf<Level, List> = Level extends unknown
  ? List extends keyof Level
    ? NonNullable<Level[List]>
    : never
  : never;
/**
 * The actors that a level needs, and what applies its gravity. An empty list needs none, and a list
 * that may be there needs its actor: the ones of a level typed `PlatformerLevel` are all needed.
 */
type Needed<Level> = {
  readonly [List in keyof Players as ListOf<Level, List> extends readonly never[]
    ? never
    : Players[List]]: Required<PlatformerActors>[Players[List]];
};

const place = ([x = 0, y = 0]: readonly number[]): { at: [number, number] } => ({ at: [x, y] });

type Settings = PlatformerMotionSettings;
/** The compiler refuses a setting that is missing here. */
const SETTINGS: { readonly [Name in keyof Settings]: Name } = {
  run: "run",
  jump: "jump",
  gravity: "gravity",
  coyoteTime: "coyoteTime",
  jumpBuffer: "jumpBuffer",
  shortJump: "shortJump",
};

/** The settings of the first one, then the ones of the second one that it does not have. */
export function settingsOf(first: Partial<Settings>, second: Partial<Settings>): Partial<Settings> {
  const settings: Partial<Settings> = {};
  for (const name of Object.values(SETTINGS)) {
    const value = first[name] ?? second[name];
    if (value !== undefined) settings[name] = value;
  }
  return settings;
}
/** The settings of the hero, over the ones of its level. The kit fills the ones that are left. */
function heroProps(level: PlatformerLevel): HeroProps {
  return { ...settingsOf(level.hero, level), at: place(level.hero.at).at };
}

/** The blocks with no name in one actor: one body with a thousand boxes is made much faster. */
function spawnBlocks(
  blocks: PlatformerLevel["blocks"],
  spawn: (props: BlockProps, place: SpawnPlace) => void,
): void {
  const boxes: BlockProps["boxes"][number][] = [];
  const named: (typeof blocks)[number][] = [];
  for (const block of blocks) {
    if (block.name !== undefined) named.push(block);
    else {
      const [offsetX, offsetY] = place(block.at).at;
      boxes.push({ w: block.w, h: block.h, offsetX, offsetY });
    }
  }
  if (boxes.length > 0) spawn({ boxes }, { at: [0, 0] });
  for (const { at, w, h, name = "" } of named)
    spawn({ name, boxes: [{ w, h, offsetX: 0, offsetY: 0 }] }, place(at));
}

/**
 * Runs `enter` when the scene starts, and not when a scene with `keepAlive` wakes: its actors slept
 * with it. Outside a scene, the error names the call of the kit.
 */
function whenEntered(enter: () => void): void {
  try {
    onEnter((_params, { fresh }) => {
      if (fresh) enter();
    });
  } catch (cause) {
    const { OUTSIDE_SCENE_CONTEXT } = GwenContextErrorCodes;
    throw new GwenContextError(OUTSIDE_SCENE_CONTEXT, "usePlatformerLevel", { cause });
  }
}

/**
 * Puts a level in the scene that calls it. Call it in a `defineScene` factory, beside your own code.
 * In dev, a mistake in the level stops here, with its path and its fix.
 *
 * @example
 * ```ts
 * const { hero, bounds } = usePlatformerLevel(cave, { hero: Hero, block: Block, enemy: Slime });
 * const camera = use2DCamera({ bounds });
 * onEnter(() => camera.follow(hero.entityId));
 * ```
 */
export function usePlatformerLevel<Level extends PlatformerLevel>(
  level: Level,
  actors: PlatformerActors & Needed<Level>,
): PlacedLevel {
  if (__GWEN_DEV__) checkLevel(level, actors);
  let entityId: EntityId | undefined;
  const coins: EntityId[] = [];
  whenEntered(() => {
    // What is made last is drawn in front: the hero is in front of its level.
    spawnBlocks(level.blocks, block.spawn);
    for (const { at, ...props } of level.platforms ?? []) platform?.spawn(props, place(at));
    for (const { at, w = 40, h = 60 } of level.respawns ?? []) respawn?.spawn({ w, h }, place(at));
    if (coin) for (const at of level.coins ?? []) coins.push(coin.spawn(place(at)));
    for (const { at, ...props } of level.enemies ?? []) enemy?.spawn(props, place(at));
    const at = __GWEN_DEV__ && hot ? hot.start() : level.hero.at;
    entityId = hero.spawn(heroProps(level), place(at));
    // After a save, the hero is not made at its start.
    const back = backs.get(entityId);
    if (back) back.at = level.hero.at;
    score?.spawn();
    if (__GWEN_DEV__) hot?.entered(entityId);
  });
  const hot = __GWEN_DEV__ ? useHotLevel(level) : undefined;
  const backs = useRespawns();
  const hero = useActor(actors.hero);
  const block = useActor(actors.block);
  const platform = actors.platform && useActor(actors.platform);
  const enemy = actors.enemy && useActor(actors.enemy);
  const coin = actors.coin && useActor(actors.coin);
  const respawn = actors.respawn && useActor(actors.respawn);
  const score = actors.score && useActor(actors.score);
  if (level.gravity !== undefined) actors.gravity?.({ y: level.gravity });
  return {
    hero: {
      get entityId() {
        if (entityId !== undefined) return entityId;
        throw new PlatformerError(
          "PLATFORMER:HERO_NOT_READY",
          "The hero is not in the scene yet.",
          {
            composable: "usePlatformerLevel",
            hint: "Read `hero.entityId` in an `onEnter`, after the call.",
          },
        );
      },
    },
    coins,
    bounds: levelBounds(level),
  };
}
