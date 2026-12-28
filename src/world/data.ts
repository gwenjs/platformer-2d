// What a world holds, and the names that TypeScript knows in it. Types only.
import type { GwenSceneName } from "@gwenjs/schema";
import type { PlatformerLevel } from "../level-data.js";

/** A level of a world: a level, and the places where a door can lead. */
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
  ? { [Key in keyof All]: To extends Name<Pick<All, Key>> ? All[Key] : never }[keyof All]
  : never;
type NamesOf<Things> = Things extends object ? Name<Things> : never;
type Places<Level> = Level extends { readonly places?: infer All } ? NamesOf<All> : never;
type Lacks<Level, Place> = Level extends unknown ? Exclude<Place, Places<Level>> : never;
/** The places of a level. When it can be one of two levels, the places that both have. */
type PlaceOf<Level> = Exclude<Places<Level>, Lacks<Level, Places<Level>>>;

/** One of these names. In a JSON file, a name is any text for TypeScript, and any text is taken. */
type Known<Given, Names> = string extends Given ? string : Names;
type DoorIn<All, Door> = Omit<WorldDoor, "from" | "to" | "place"> &
  (Door extends { readonly from: infer From; readonly to: infer To; readonly place?: infer Place }
    ? {
        readonly from: Known<From, Name<All>>;
        readonly to: Known<To, Name<All>>;
        readonly place?: Known<To | Place, PlaceOf<LevelOf<All, To>>>;
      }
    : unknown);
type DoorsIn<All, Doors> = { readonly [Index in keyof Doors]: DoorIn<All, Doors[Index]> };
type ScenesIn<All, Scenes> = {
  readonly [Level in Name<All>]?: Known<Scenes[Level & keyof Scenes], GwenSceneName>;
};

/** A world as it is written: TypeScript does not know the scenes of a JSON file. */
export type Written = Omit<World, "scene" | "scenes"> & {
  readonly scene?: string;
  readonly scenes?: Readonly<Record<string, string | undefined>>;
};
/** What `defineWorld` takes: a world whose names are the ones of its levels. */
export type Checked<Given extends Written> = [Given] extends [never]
  ? Given
  : {
      readonly start: Known<Given["start"], Name<Given["levels"]>>;
      readonly levels: Given["levels"];
      readonly doors: DoorsIn<Given["levels"], Given["doors"]>;
      readonly scene?: Known<Given["scene"], GwenSceneName>;
      readonly scenes?: ScenesIn<Given["levels"], Given["scenes"]>;
    };
