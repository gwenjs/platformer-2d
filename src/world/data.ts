// What a world holds, and the names that TypeScript knows in it. Types only.
import type { GwenSceneName } from "@gwenjs/schema";
import type { PlatformerLevel } from "../level-data.js";

/**
 * A level of a world: a level, and the places where a door can lead. Write it with
 * `satisfies WorldLevel`: with `: WorldLevel`, TypeScript forgets the names of its places.
 */
export interface WorldLevel extends PlatformerLevel {
  /** The name of each place, and where the centre of the hero arrives: `[x, y]`. */
  readonly places?: Readonly<Record<string, readonly number[]>>;
}
export type Levels = Readonly<Record<string, WorldLevel>>;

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

/** The names of these things, as text: `levels: { 1: cave }` has the name `"1"`. */
export type Name<Things> = `${keyof Things & (string | number)}`;
type LevelOf<All, To> = To extends string
  ? {
      [Key in keyof All]-?: To extends Name<Pick<All, Key>> ? Exclude<All[Key], undefined> : never;
    }[keyof All]
  : never;
type NamesOf<Things> = Things extends object ? Name<Things> : never;
// The first line is for a level of type `any`: its places are any text.
type Places<Level> = unknown extends Level
  ? string
  : Level extends { readonly places?: infer All }
    ? NamesOf<All>
    : never;
type Lacks<Level, Place> = Level extends unknown ? Exclude<Place, Places<Level>> : never;
/** The places of a level. When it can be one of two levels, the places that both have. */
type PlaceOf<Level> = Exclude<Places<Level>, Lacks<Level, Places<Level>>>;

/**
 * One of these names. `Given` is the type of `start` and of the name: in a JSON file, both are any
 * text for TypeScript, and any text is taken.
 */
type Known<Given, Names> = string extends Given ? string : Names;
type At<Things, Key> = Key extends keyof Things ? Things[Key] : unknown;
type DoorIn<All, Start, Door, Level = LevelOf<All, At<Door, "to">>> = Omit<
  WorldDoor,
  "from" | "to" | "place"
> & {
  readonly from: Known<Start & At<Door, "from">, Name<All>>;
  readonly to: Known<Start & At<Door, "to">, Name<All>>;
  // With no such level, the error is the one of `to` only.
  readonly place?: [Level] extends [never]
    ? string
    : Known<Start & At<Door, "place">, PlaceOf<Level>>;
};
type DoorsIn<All, Start, Doors> = {
  readonly [Index in keyof Doors]: DoorIn<All, Start, Doors[Index]>;
};
type ScenesIn<All, Start, Scenes> = {
  readonly [Level in Name<All>]?: Known<Start & At<Scenes, Level>, GwenSceneName>;
};

/** A world while it is written: with less than this, an editor could not offer the names. */
export interface Written {
  readonly start?: string;
  readonly levels: Levels;
  readonly doors?: readonly Partial<WorldDoor>[];
  readonly scene?: string;
  readonly scenes?: Readonly<Record<string, string | undefined>>;
}
/** What `defineWorld` takes: a world whose names are the ones of its levels. */
export type Checked<Given extends Written> = [Given] extends [never]
  ? Given
  : {
      readonly start: Known<Given["start"], Name<Given["levels"]>>;
      readonly levels: Given["levels"];
      readonly doors: DoorsIn<Given["levels"], Given["start"], Given["doors"]>;
      readonly scene?: Known<Given["start"] & Given["scene"], GwenSceneName>;
      readonly scenes?: ScenesIn<Given["levels"], Given["start"], Given["scenes"]>;
    };
