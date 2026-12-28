// Makes the levels of the kit from a project of LDtk. The other files here do not know the kit.
import type { PlatformerMotionSettings } from "../motion.js";
import type { WorldLevel } from "../world/data.js";

/** A number, or the name of the field of the entity that holds it. */
type Value = number | string;
/** `path` is the name of a field of type `Point` or `Array<Point>`. */
type OnPath = { readonly path?: string; readonly speed?: Value };
type Named = { readonly name?: string };

/**
 * What an entity can be in a level, and the values it takes there. Each value comes from the field
 * of the entity that has its name, or from the one that the config says.
 */
interface Roles {
  hero: { readonly [Name in keyof PlatformerMotionSettings]?: Value };
  blocks: Named;
  platforms: OnPath;
  enemies: OnPath;
  coins: object;
  places: Named;
}
type Role = keyof Roles;
/** `false` leaves the entity out of the level. */
export type LdtkEntity =
  | false
  | Role
  | { [Name in Role]: { readonly as: Name } & Roles[Name] }[Role];

export interface LdtkOptions {
  /** What each entity of the project is, by its name in LDtk. */
  readonly entities: Readonly<Record<string, LdtkEntity>>;
  /** The values of the `IntGrid` layers that are blocks: their name, or their number. */
  readonly solid?: readonly (string | number)[];
  /** World units for one pixel. Default 1. A speed or a setting is in world units already. */
  readonly scale?: number;
  /** The levels to read. Default: all of them. */
  readonly levels?: readonly string[];
}

/**
 * The levels of a project, by their name in LDtk: the same data as levels written by hand. `file` is
 * the name to say in an error. `open` gives the text of another file of the project.
 */
export function readLevels(
  _file: string,
  _text: string,
  _open: (path: string) => string,
  _options: LdtkOptions,
): ReadonlyMap<string, WorldLevel> {
  return new Map();
}
