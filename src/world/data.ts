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
