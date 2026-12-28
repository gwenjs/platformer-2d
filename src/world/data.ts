// What a world holds, and the names that TypeScript knows in it. Types only.
import type { GwenSceneName } from "@gwenjs/schema";
import type { PlatformerLevel } from "../level-data.js";

/** A level of a world: a level, and the places where a door can lead. */
export interface WorldLevel extends PlatformerLevel {
  /** The name of each place, and where the centre of the hero arrives: `[x, y]`. */
  readonly places?: Readonly<Record<string, readonly number[]>>;
}
export type Levels = Readonly<Record<string, WorldLevel>>;

export type Name<Things> = keyof Things & string;
type PlaceOf<Level> = Level extends { readonly places?: infer Places }
  ? Name<NonNullable<Places>>
  : never;

/** A door: where it is, and where it leads. */
export interface WorldDoor {
  /** The level it is in. */
  readonly from: string;
  /** Its centre there, `[x, y]`. */
  readonly at: readonly number[];
  /** Its size, in world units. Default 40 by 60. */
  readonly w?: number;
  readonly h?: number;
  /** The level it leads to. */
  readonly to: string;
  /** The place of that level where the hero arrives. Default: the start of its hero. */
  readonly place?: string;
}

/** A door between two levels that TypeScript knows: `place` is one of the level `to`. */
type DoorOf<All extends Levels> = Omit<WorldDoor, "from" | "to" | "place"> & {
  readonly from: Name<All>;
} & { [To in Name<All>]: { readonly to: To; readonly place?: PlaceOf<All[To]> } }[Name<All>];

/** The levels of a game, and the doors between them. */
export interface World<All extends Levels = Levels> {
  /** The level where the game starts. */
  readonly start: string;
  readonly levels: All;
  readonly doors: readonly WorldDoor[];
  /** The scene that plays the levels. Default `"Level"`. */
  readonly scene?: GwenSceneName;
  /** The levels with a scene of their own: `{ castle: "Boss" }`. */
  readonly scenes?: Readonly<Record<string, GwenSceneName | undefined>>;
}

/**
 * What `defineWorld` takes: a world whose names are the ones of its levels. In a JSON file, a name is
 * any text for TypeScript: `Start` is then `string`, and any name is taken.
 */
export interface WorldOf<All extends Levels, Start extends string> extends World<All> {
  readonly start: string extends Start ? Start : Name<All>;
  readonly doors: readonly (string extends Start ? WorldDoor : DoorOf<All>)[];
  readonly scenes?: { readonly [Level in Name<All>]?: GwenSceneName };
}
