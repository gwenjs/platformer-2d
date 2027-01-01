// What is wrong in a level, said to the author of the game. The build runs it in Node, and the game in
// dev only: a shipped game has none of it.
import type { GwenConstantReport } from "@gwenjs/schema";
import { PlatformerError } from "./errors.js";
import type { PlatformerLevel } from "./level-data.js";
import type { PlatformerMotionSettings } from "./motion.js";
import type { WorldLevel } from "./world/data.js";

/** The keys and the places in lists, from the thing that is checked to the wrong value. */
type Path = readonly (string | number)[];
export type Say = (path: Path, what: string) => void;
/** Reads one value, and says each mistake with its path. A JSON file is not typed: it reads all. */
export type Rule = (value: unknown, path: Path, say: Say) => void;
/** One rule for each key of `Thing`: the compiler refuses a list that misses one. */
export type Rules<Thing> = { readonly [Key in keyof Required<Thing>]: Rule };
type Item<List extends "blocks" | "platforms" | "enemies" | "respawns"> = NonNullable<
  PlatformerLevel[List]
>[number];

function show(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(show).join(", ")}]`;
  if (typeof value === "string") return JSON.stringify(value);
  return typeof value === "object" && value !== null ? "an object" : String(value);
}

export const must =
  (right: (value: unknown) => boolean, fix: string): Rule =>
  (value, path, say) => {
    if (!right(value)) say(path, `is ${show(value)}. ${fix}`);
  };
export const optional =
  (rule: Rule): Rule =>
  (value, path, say) => {
    if (value !== undefined) rule(value, path, say);
  };
export const list =
  (rule: Rule): Rule =>
  (value, path, say) => {
    if (Array.isArray(value)) value.forEach((item, i) => rule(item, [...path, i], say));
    else say(path, `is ${show(value)}. Give a list.`);
  };
export const keys =
  (rules: Readonly<Record<string, Rule>>, ofWorlds: readonly string[] = []): Rule =>
  (value, path, say) => {
    if (!isObject(value)) {
      say(path, `is ${show(value)}. Give an object.`);
      return;
    }
    const given = new Map<string, unknown>(Object.entries(value));
    const known = Object.keys(rules);
    for (const key of given.keys()) {
      if (known.includes(key)) continue;
      const near = nearest(key, known);
      const fix = ofWorlds.includes(key)
        ? "Only `useWorldLevel` reads it."
        : near
          ? `Did you mean ${near}?`
          : `The keys are: ${known.join(", ")}.`;
      say([...path, key], `is not known. ${fix}`);
    }
    for (const [key, rule] of Object.entries(rules)) rule(given.get(key), [...path, key], say);
  };
const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null && !Array.isArray(value);
/** An object whose keys are names. */
export const named =
  (rule: Rule): Rule =>
  (value, path, say) => {
    object(value, path, say);
    if (!isObject(value)) return;
    for (const [name, item] of Object.entries(value)) rule(item, [...path, name], say);
  };

/** How many letters to add, remove or change to go from `a` to `b`. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const [left = 0, above = 0, corner = 0] = [next[j - 1], row[j], row[j - 1]];
      next.push(Math.min(left + 1, above + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}
/** The key that was meant: one letter in three may be wrong. With two as near, nobody knows. */
export function nearest(key: string, known: readonly string[]): string | undefined {
  const [near, other] = known
    .map((name) => ({ name, far: distance(key.toLowerCase(), name.toLowerCase()) }))
    .filter(({ far }) => far <= key.length / 3)
    .sort((a, b) => a.far - b.far);
  return near?.far === other?.far ? undefined : near?.name;
}

export const object = must(isObject, "Give an object.");
export const finite = (value: unknown): value is number => Number.isFinite(value);
const number = must(finite, "Give a finite number.");
export const size = must((value) => finite(value) && value > 0, "Give a finite number above 0.");
export const at = must(
  (value) => Array.isArray(value) && value.length === 2 && value.every(finite),
  "Give [x, y]: two finite numbers.",
);
export const text = must((value) => typeof value === "string", "Give a text.");
export const flag = must((value) => typeof value === "boolean", "Give true or false.");
export const fall = optional(
  must(
    (value) => typeof value === "boolean" || (finite(value) && value >= 0),
    "Give 0 or more world units, or false.",
  ),
);

const setting = optional(number);
export const settings: Rules<PlatformerMotionSettings> = {
  run: setting,
  jump: setting,
  gravity: setting,
  coyoteTime: setting,
  jumpBuffer: setting,
  shortJump: setting,
};
const path = { from: number, to: number, speed: number, vertical: optional(flag) };
const hero: Rules<PlatformerLevel["hero"]> = { at, ...settings };
const block: Rules<Item<"blocks">> = { at, w: size, h: size, name: optional(text) };
const platform: Rules<Item<"platforms">> = { at, w: size, h: size, ...path };
const enemy: Rules<Item<"enemies">> = { at, ...path };
const respawn: Rules<Item<"respawns">> = { at, w: optional(size), h: optional(size) };
const rules: Rules<PlatformerLevel> = {
  hero: keys(hero),
  blocks: list(keys(block)),
  platforms: optional(list(keys(platform))),
  enemies: optional(list(keys(enemy))),
  coins: optional(list(at)),
  respawns: optional(list(keys(respawn))),
  ...settings,
};
const ofWorld = keys({ ...rules, places: optional(named(at)), fall });
/** What each call takes: the error names it. `usePlatformerLevel` knows no door, so no place. */
const readers = {
  usePlatformerLevel: keys(rules, ["places", "fall"]),
  platformerLevel: ofWorld,
  useWorldLevel: ofWorld,
};
type Call = keyof typeof readers;

/** A place inside a block: on its edge, to a thousandth, a place is free. */
const inside = (x: number, y: number, { at: [blockX = 0, blockY = 0], w, h }: Item<"blocks">) =>
  Math.abs(x - blockX) < w / 2 - 0.001 && Math.abs(y - blockY) < h / 2 - 0.001;
/** How far to go up to be out of all the blocks. On a side or under them, the hero may fall for ever. */
function wayUp(x: number, y: number, blocks: PlatformerLevel["blocks"]): number {
  // From the lowest one: over a block, there may be another one, that it touches or not.
  const over = blocks
    .filter(({ at: [blockX = 0], w }) => Math.abs(x - blockX) < w / 2)
    .map(({ at: [, blockY = 0], h }) => ({ top: blockY - h / 2, low: blockY + h / 2 }))
    .sort((a, b) => b.low - a.low);
  let free = y;
  for (const { top, low } of over) if (free > top && free < low + 0.001) free = top;
  // In thousandths, with no 0.30000000000000004.
  return Math.ceil((y - free) * 1000 - 1e-6) / 1000;
}

/** What each value alone does not say. Read once all of them are right. */
function between(level: WorldLevel, say: Say): void {
  const { blocks, platforms = [], enemies = [], respawns = [], places = {} } = level;
  const starts: (readonly [Path, readonly number[], string])[] = [
    [["hero", "at"], level.hero.at, "hero"],
    ...respawns.map((point, i) => [["respawns", i, "at"], point.at, "point"] as const),
    ...Object.entries(places).map(([name, place]) => [["places", name], place, "place"] as const),
  ];
  for (const [path, [x = 0, y = 0], who] of starts) {
    const block = blocks.findIndex((one) => inside(x, y, one));
    const move = `Move the ${who} up by ${wayUp(x, y, blocks)} or more: +y is down.`;
    if (block >= 0) say(path, `is inside level.blocks.${block}. ${move}`);
  }
  for (const [name, things] of Object.entries({ platforms, enemies }))
    for (const [i, { from, to }] of things.entries())
      if (from >= to)
        say(
          [name, i, "from"],
          `is ${from} and its to is ${to}. Give a from that is less than to. To start the other way, give a speed below 0.`,
        );
}

const MOST = 10;
/** The first mistakes, one on each line, and how many more there are. */
export function linesOf(mistakes: readonly string[]): string {
  const lines = mistakes.slice(0, MOST);
  if (mistakes.length > MOST) lines.push(`and ${mistakes.length - MOST} more.`);
  return lines.map((line) => `- ${line}`).join("\n");
}

export const invalid = (lines: readonly string[], composable: Call) =>
  new PlatformerError("PLATFORMER:LEVEL_INVALID", `The level cannot start:\n${linesOf(lines)}`, {
    composable,
  });
/** A running game: the error is thrown as it is. */
const game: GwenConstantReport = {
  raise(_path, error) {
    throw error;
  },
};

function readWith(rule: Rule, value: unknown, say: Say): value is WorldLevel {
  let right = true;
  rule(value, [], (path, what) => {
    right = false;
    say(path, what);
  });
  return right;
}

/**
 * Throws one error with the mistakes in the data of a level, each with its path and its fix. The build
 * calls it with its own `report`, and shows the place of the first one. The game calls it in dev, and
 * says the same.
 */
export function checkLevel(level: unknown, call: Call, report = game): void {
  const paths: Path[] = [];
  const lines: string[] = [];
  const say: Say = (path, what) => {
    paths.push(path);
    lines.push(`${["level", ...path].join(".")} ${what}`);
  };
  if (readWith(readers[call], level, say)) between(level, say);
  const [first] = paths;
  if (first) report.raise(first, invalid(lines, call));
}
