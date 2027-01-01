// What is wrong in a world, said to the author of the game. Dev only: a shipped game has none of it.
import { PlatformerError } from "../errors.js";
import {
  at,
  fall,
  flag,
  keys,
  linesOf,
  list,
  named,
  nearest,
  object,
  optional,
  settings,
  size,
  text,
} from "../level-checks.js";
import type { Rule, Rules } from "../level-checks.js";
import type { World, WorldDoor } from "./data.js";

/** `useWorldLevel` reads all of a level, when it is played. One that is not in this build is `undefined`. */
const level: Rule = (value, path, say) => {
  object(value, path, say);
  if (typeof value !== "object" || value === null) return;
  if ("places" in value) optional(named(at))(value.places, [...path, "places"], say);
  if ("fall" in value) fall(value.fall, [...path, "fall"], say);
};
const door: Rules<WorldDoor> = {
  from: text,
  at,
  w: optional(size),
  h: optional(size),
  to: text,
  place: optional(text),
};
const keep: Rules<NonNullable<World["keep"]>> = { coins: optional(flag) };
const rules: Rules<World> = {
  start: text,
  levels: named(optional(level)),
  doors: list(keys(door)),
  scene: optional(text),
  scenes: optional(named(optional(text))),
  keep: optional(keys(keep)),
  fall,
  ...settings,
};
const readWorld = keys(rules);
function isWorld(value: unknown, say: (mistake: string) => void): value is World {
  let right = true;
  readWorld(value, ["world"], (path, what) => {
    right = false;
    say(`${path.join(".")} ${what}`);
  });
  return right;
}

/** The names that are not there. Read once each value is right. */
function* unknown({ start, levels, doors, scenes = {} }: World): Generator<string> {
  const there = Object.keys(levels).filter((name) => levels[name] !== undefined);
  const known = (path: string, name: string, names = there, what = "levels"): string[] => {
    if (names.includes(name)) return [];
    const near = nearest(name, names);
    const fix = near ? `Did you mean ${near}?` : `The ${what} are: ${names.join(", ") || "none"}.`;
    return [`${path} is ${JSON.stringify(name)}. ${fix}`];
  };
  yield* known("world.start", start);
  // A level that is not in this build has no door and no scene to make: nothing reads them.
  const all = Object.keys(levels);
  for (const name of Object.keys(scenes))
    if (!all.includes(name)) yield* known("A key of world.scenes", name);
  for (const [i, { from, to, place }] of doors.entries()) {
    if (!all.includes(from)) yield* known(`world.doors.${i}.from`, from);
    yield* known(`world.doors.${i}.to`, to);
    const places = Object.keys(levels[to]?.places ?? {});
    if (place !== undefined && there.includes(to))
      yield* known(`world.doors.${i}.place`, place, places, `places of ${to}`);
  }
}

/**
 * Throws one error with the mistakes of a world, each with its path and its fix: GWEN shows it on the
 * page.
 */
export function checkWorld(world: unknown): void {
  const mistakes: string[] = [];
  if (isWorld(world, (mistake) => mistakes.push(mistake))) mistakes.push(...unknown(world));
  if (mistakes.length === 0) return;
  const message = `The world cannot start:\n${linesOf(mistakes)}`;
  throw new PlatformerError("PLATFORMER:WORLD_INVALID", message, { composable: "defineWorld" });
}
