// What a level holds, and what it gives to each actor. Types only.
import type { EntityId } from "@gwenjs/schema";
import type { PlatformerMotionSettings } from "./motion.js";

/** `[x, y]`, in world units. A list of numbers, as TypeScript reads one in a JSON file. */
type Point = readonly number[];

/** What the hero gets: its start, and the settings of the level, then its own. */
export interface HeroProps extends Readonly<Partial<PlatformerMotionSettings>> {
  /** Where it starts, in world units. */
  readonly at: readonly [x: number, y: number];
}

/**
 * What the actor of the blocks gets. One actor holds all the blocks with no name: one body is much
 * faster to make than a thousand. A block with a name is an actor of its own, with one box: name
 * the ones that need it only.
 */
export interface BlockProps {
  /** The name in the level, if it has one: for a look of its own, or a block that breaks. */
  readonly name?: string;
  /** Each box, from the place of the actor. Give each one to `useBoxCollider`. */
  readonly boxes: readonly {
    readonly w: number;
    readonly h: number;
    readonly offsetX: number;
    readonly offsetY: number;
  }[];
}

/** What an enemy gets: it goes back and forth between two places. */
export interface EnemyProps {
  /**
   * The two ends of its centre, in world units: two x, or two y with `vertical`. `from` is less than
   * `to`. An enemy that starts outside of them comes in first.
   */
  readonly from: number;
  readonly to: number;
  /**
   * In world units per second. Between its two ends, it starts to the right, or down with
   * `vertical`. With a speed below 0, to the left, or up.
   */
  readonly speed: number;
  /** `true`: up and down. Default: left and right. */
  readonly vertical?: boolean;
}

/** What a moving platform gets: a path, as an enemy, and its size. */
export interface PlatformProps extends EnemyProps {
  readonly w: number;
  readonly h: number;
}

/** What a respawn point gets: the size of the zone that the hero touches, in world units. */
export interface RespawnPointProps {
  readonly w: number;
  readonly h: number;
}

/** A thing of the level. */
interface Placed {
  /** Its centre, `[x, y]`, in world units. +y is down. */
  readonly at: Point;
}

/**
 * A level: plain data, with no function and no actor in it. A JSON file is one. The settings of
 * the movement at its root are for its hero, and `gravity` for every dynamic body too.
 */
export interface PlatformerLevel extends Readonly<Partial<PlatformerMotionSettings>> {
  /** Its settings win over the ones of the level. */
  readonly hero: Placed & Readonly<Partial<PlatformerMotionSettings>>;
  /** What does not move. A block with a name is an actor of its own. */
  readonly blocks: readonly (Placed & {
    readonly w: number;
    readonly h: number;
    readonly name?: string;
  })[];
  readonly platforms?: readonly (Placed & PlatformProps)[];
  readonly enemies?: readonly (Placed & EnemyProps)[];
  /** The place of each coin. */
  readonly coins?: readonly Point[];
  /**
   * Once the hero touched one, it comes back there: its centre goes to `at`. The zone is 40 by 60,
   * or `w` by `h`.
   */
  readonly respawns?: readonly (Placed & Partial<RespawnPointProps>)[];
}

/** What a level gives to its scene. */
export interface PlacedLevel {
  readonly hero: {
    /** There once the scene started: read it in an `onEnter`, after the call. */
    readonly entityId: EntityId;
  };
  /**
   * The coins that the level was made with, in its order. There once the scene started, and the ids
   * stay when a coin is taken. In a world, the coins taken before are not in it, unless `keep.coins`
   * is `false`.
   */
  readonly coins: readonly EntityId[];
  /**
   * The box around the level, in world units: `x` and `y` are its top left. On a camera, its top is a
   * ceiling: in a level higher than the screen, the view does not go over it, and a hero that jumps
   * there leaves the screen. For a camera, see {@link cameraBounds}.
   */
  readonly bounds: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /**
   * For a camera: the same sides and the same bottom as `bounds`, and no top. The view goes as high as
   * the hero.
   */
  readonly cameraBounds: PlacedLevel["bounds"];
}
