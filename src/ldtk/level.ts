// Makes the levels of the kit from a project of LDtk. The other files here do not know the kit.
import { formatReceived } from "@gwenjs/schema";
import type { GwenConfigIssue } from "@gwenjs/schema";
import { PlatformerError } from "../errors.js";
import type { LdtkNames } from "../ldtk.js";
import type { PlatformerLevel } from "../level-data.js";
import type { PlatformerMotionSettings } from "../motion.js";
import type { WorldLevel } from "../world/data.js";
import { ProjectError, readProject } from "./project.js";
import type { Drawn, Entity, Field, Point, Project } from "./project.js";
import { rectangles } from "./rectangles.js";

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

/** These names of the projects of the game, or any text when nothing says them yet. */
type Names<Kind extends string, All = LdtkNames> = All extends {
  readonly [Key in Kind]: infer Name extends string;
}
  ? Name
  : string;

export interface LdtkOptions {
  /** What each entity of the project is, by its name in LDtk. */
  readonly entities: { readonly [Name in Names<"entities">]?: LdtkEntity };
  /** The values of the `IntGrid` layers that are blocks: their name, or their number. */
  readonly solid?: readonly (Names<"solid"> | number)[];
  /** World units for one pixel. Default 1. A speed or a setting is in world units already. */
  readonly scale?: number;
  /** The levels to read. Default: all of them. */
  readonly levels?: readonly Names<"levels">[];
}

/** A level of a project: the lists that hold something, and the names of its places. */
export type LdtkLevel<
  Lists extends "platforms" | "enemies" | "coins",
  Places extends string,
> = Pick<WorldLevel, "hero" | "blocks"> &
  Required<Pick<WorldLevel, Lists>> & { readonly places: Readonly<Record<Places, Point>> };

/** The values of each role, `true` for one that can be a number too. The compiler asks for all. */
const VALUES: { readonly [Name in Role]: Readonly<Record<keyof Roles[Name], boolean>> } = {
  hero: {
    run: true,
    jump: true,
    gravity: true,
    coyoteTime: true,
    jumpBuffer: true,
    shortJump: true,
  },
  blocks: { name: false },
  platforms: { path: false, speed: true },
  enemies: { path: false, speed: true },
  coins: {},
  places: { name: false },
};

/** What is wrong in `gwen.config.ts`: nothing checks its types when the game is built. */
export function checkOptions(options: Partial<LdtkOptions>): GwenConfigIssue[] {
  const issues: GwenConfigIssue[] = [];
  const say = (path: string, expected: string, value: unknown): void =>
    void issues.push({ path, expected, received: formatReceived(value), owner: "platformer-2d" });
  const { scale = 1, entities, solid = [], levels = [], ...others } = options;
  for (const [key, value] of Object.entries(others))
    say(key, "one of: entities, solid, scale, levels", value);
  if (!(Number.isFinite(scale) && scale > 0)) say("scale", "a number above 0", scale);
  if (!(Array.isArray(solid) && solid.every((one) => /string|number/.test(typeof one))))
    say("solid", "a list of names or numbers", solid);
  if (!(Array.isArray(levels) && levels.every((one) => typeof one === "string")))
    say("levels", "a list of names", levels);
  if (!entities || typeof entities !== "object")
    say("entities", "what each entity of LDtk is", entities);
  for (const [name, given] of Object.entries(entities ?? {})) {
    if (given === undefined || given === false) continue;
    const { as, ...from } = given && typeof given === "object" ? given : { as: given };
    const values = new Map(Object.entries(Object.hasOwn(VALUES, as) ? VALUES[as] : {}));
    if (!Object.hasOwn(VALUES, as))
      say(`entities.${name}`, `false, or one of: ${Object.keys(VALUES).join(", ")}`, as);
    else
      for (const [key, value] of Object.entries(from)) {
        const path = `entities.${name}.${key}`;
        const number = values.get(key);
        if (number === undefined)
          say(path, `a value of "${as}": ${[...values.keys()].join(", ") || "none"}`, value);
        else if (typeof value !== "string" && !(number && Number.isFinite(value)))
          say(path, `the name of a field${number ? ", or a number" : ""}`, value);
      }
  }
  return issues;
}

type Say = (mistake: string) => void;
/** One entity, with where its values come from. */
interface Played {
  readonly entity: Entity;
  readonly from: Readonly<Record<string, Value | undefined>>;
  /** Says a mistake, with the level, the entity and the field if there is one. */
  readonly say: (mistake: string, field?: string) => void;
}

const NUMBERS = ["Int", "Float"];
const TEXTS = ["String", "Multilines"];
const POINTS = ["Point", "Array<Point>"];

/** The field that holds this value, checked. With `optional`, one that is not there says nothing. */
function fieldOf(
  { entity, from, say }: Played,
  key: string,
  types: readonly string[],
  optional = false,
): Field | undefined {
  const name = String(from[key] ?? key);
  const field = entity.fields.get(name);
  const wanted = types.join(" or ");
  if (field === undefined) {
    if (!optional || from[key] !== undefined)
      say(
        `it is not there. Add it in LDtk, of type ${wanted}, or name another one: ${key}: "…".`,
        name,
      );
    return undefined;
  }
  if (!types.includes(field.type)) say(`its type is ${field.type}. Use ${wanted}.`, name);
  else if (field.value !== null) return field;
  else if (!optional) say("it is empty. Give it a value in LDtk.", name);
  return undefined;
}
function numberOf(played: Played, key: string, optional = false): number | undefined {
  const given = played.from[key];
  if (typeof given === "number") return given;
  const field = fieldOf(played, key, NUMBERS, optional);
  if (typeof field?.value === "number") return field.value;
  if (field)
    played.say(
      "its value is not a number. Open the project in LDtk and save it.",
      String(given ?? key),
    );
  return undefined;
}
function textOf(played: Played, key: string): string | undefined {
  const value = fieldOf(played, key, TEXTS, true)?.value;
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** Its two ends: from where it is drawn, along the points of its field. In pixels. */
function pathOf(played: Played): { from: number; to: number; speed: number; vertical?: true } {
  const { entity } = played;
  const say = (mistake: string): void => played.say(mistake, String(played.from["path"] ?? "path"));
  const field = fieldOf(played, "path", POINTS);
  // The points give the way: a sign is not one.
  const speed = Math.abs(numberOf(played, "speed") ?? 0);
  if (field === undefined) return { from: 0, to: 0, speed };
  const cells = field.cells.map(([x, y]): Point => [x - entity.cell[0], y - entity.cell[1]]);
  // In cells from its own one: an entity is not in the middle of its cell.
  const [across, up] = [0, 1].map((axis) => cells.some((cell) => cell[axis] !== 0));
  if (!across && !up) say("it goes nowhere. Draw a point in another cell.");
  if (across && up)
    say("it turns. Draw its points in one row or in one column, with the cell of the entity.");
  const axis = up ? 1 : 0;
  const steps = [0, ...cells.map((cell) => cell[axis])];
  const end = (step: number): number => entity.centre[axis] + step * entity.grid;
  const back = (steps.find((step) => step !== 0) ?? 0) < 0;
  return {
    from: end(Math.min(...steps)),
    to: end(Math.max(...steps)),
    // To its first point first.
    speed: back ? -speed : speed,
    ...(axis === 1 ? { vertical: true as const } : {}),
  };
}

const where = ({ name, at: [x, y] }: Entity): string => `${name} at [${x}, ${y}]`;

/** Changes the numbers of a level from pixels to world units. A speed is in units already. */
function levelOf(drawn: Drawn, options: LdtkOptions, sayAll: Say): WorldLevel | undefined {
  const { scale = 1, solid = [] } = options;
  const units = ([x, y]: Point): readonly [number, number] => [x * scale, y * scale];
  const heroes: Played[] = [];
  const blocks: PlatformerLevel["blocks"][number][] = [];
  const platforms: NonNullable<PlatformerLevel["platforms"]>[number][] = [];
  const enemies: NonNullable<PlatformerLevel["enemies"]>[number][] = [];
  const coins: Point[] = [];
  const places = new Map<string, Played>();

  for (const { at, grid, columns, values, names } of drawn.layers) {
    const isSolid = (value: number): boolean =>
      value !== 0 && (solid.includes(value) || solid.includes(names.get(value) ?? value));
    const cells = Uint8Array.from(values, (value) => (isSolid(value) ? 1 : 0));
    for (const { x, y, w, h } of rectangles(cells, columns))
      blocks.push({
        at: units([at[0] + (x + w / 2) * grid, at[1] + (y + h / 2) * grid]),
        w: w * grid * scale,
        h: h * grid * scale,
      });
  }
  for (const entity of drawn.entities) {
    const given = options.entities[entity.name];
    if (given === undefined || given === false) continue;
    const { as, ...from } = typeof given === "string" ? { as: given } : given;
    const say: Played["say"] = (mistake, field) =>
      sayAll(
        `${drawn.name}, ${where(entity)}${field === undefined ? "" : `, field "${field}"`}: ${mistake}`,
      );
    const played: Played = { entity, from, say };
    const at = units(entity.centre);
    const size = { w: entity.w * scale, h: entity.h * scale };
    const path = (): ReturnType<typeof pathOf> => {
      const { from: start, to, ...way } = pathOf(played);
      return { from: start * scale, to: to * scale, ...way };
    };
    if (as === "hero") heroes.push(played);
    else if (as === "coins") coins.push(at);
    else if (as === "enemies") enemies.push({ at, ...path() });
    else if (as === "platforms") platforms.push({ at, ...size, ...path() });
    else if (as === "blocks") {
      const name = textOf(played, "name");
      blocks.push({ at, ...size, ...(name === undefined ? {} : { name }) });
    } else {
      const name = textOf(played, "name") ?? entity.name;
      const other = places.get(name);
      if (other)
        say(
          `the place "${name}" is ${where(other.entity)} too. Give each one a name, in a field of type String: name: "…".`,
        );
      places.set(name, played);
    }
  }
  const [first, second] = heroes;
  if (second) second.say(`the hero is ${where(first?.entity ?? second.entity)} too. Keep one.`);
  const settings: Record<string, number> = {};
  for (const name of Object.keys(VALUES.hero)) {
    const value = first && numberOf(first, name, true);
    if (value !== undefined) settings[name] = value;
  }
  // Sorted: the order of the file changes when the author moves a layer.
  const sorted = [...places].sort(([a], [b]) => (a < b ? -1 : 1));
  const start = first?.entity ?? sorted[0]?.[1].entity;
  if (start === undefined) {
    sayAll(`${drawn.name}: it has no hero, and no place where one arrives. Add one of them.`);
    return undefined;
  }
  return {
    hero: { at: units(start.centre), ...settings },
    blocks,
    platforms,
    enemies,
    coins,
    places: Object.fromEntries(sorted.map(([name, { entity }]) => [name, units(entity.centre)])),
  };
}

const MOST = 10;
function linesOf(title: string, mistakes: readonly string[]): string {
  const lines = mistakes.slice(0, MOST);
  if (mistakes.length > MOST) lines.push(`and ${mistakes.length - MOST} more.`);
  return `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`;
}
export const invalid = (message: string, cause?: unknown): PlatformerError =>
  new PlatformerError("PLATFORMER:LDTK_INVALID", message, { composable: "ldtk", cause });

/** `readProject`, with the error of the kit. */
export function openProject(...given: Parameters<typeof readProject>): Project {
  try {
    return readProject(...given);
  } catch (cause) {
    if (cause instanceof ProjectError) throw invalid(cause.message, cause);
    throw cause;
  }
}

/** The names of the config that no project has: a wrong one would be silent. */
export function checkNames(projects: Iterable<Project>, options: LdtkOptions): void {
  const all = [...projects];
  const { entities, solid = [], levels = [] } = options;
  const given: [string, (string | number)[], (string | number)[]][] = [
    ["entities", Object.keys(entities), all.flatMap((project) => project.entities)],
    ["solid", [...solid], all.flatMap((project) => project.values)],
    ["levels", [...levels], all.flatMap((project) => project.levels.map(({ name }) => name))],
  ];
  const mistakes = given.flatMap(([option, names, there]) =>
    names
      .filter((name) => !there.includes(name))
      .map(
        (name) =>
          `${option}: ${JSON.stringify(name)} is in no project of src/. Give one of: ${[...new Set(there)].join(", ") || "none"}.`,
      ),
  );
  if (mistakes.length > 0) throw invalid(linesOf("gwen.config names what is not there", mistakes));
}

/**
 * The levels of a project, by their name in LDtk: the same data as levels written by hand. `file` is
 * the name to say in an error.
 */
export function readLevels(
  file: string,
  project: Project,
  options: LdtkOptions,
): ReadonlyMap<string, WorldLevel> {
  const mistakes: string[] = [];
  const unknown = project.entities.filter((name) => !Object.hasOwn(options.entities, name));
  if (unknown.length > 0)
    mistakes.push(
      `The config does not say what these entities are. Give each one, or paste this in \`entities\` to leave them out:\n  ${unknown.map((name) => `${JSON.stringify(name)}: false,`).join(" ")}`,
    );
  const levels = new Map<string, WorldLevel>();
  if (mistakes.length === 0)
    for (const drawn of project.levels) {
      if (options.levels && !options.levels.includes(drawn.name)) continue;
      const level = levelOf(drawn, options, (mistake) => mistakes.push(mistake));
      if (level) levels.set(drawn.name, level);
    }
  if (mistakes.length === 0) return levels;
  throw invalid(linesOf(`${file} cannot be read`, mistakes));
}
