// What is wrong in a level, said to the author of the game. Dev only: a shipped game has none of it.
import { useEngine } from "#gwen/core";
import { useLogger } from "@gwenjs/kit";
import { PlatformerError } from "./errors.js";
import type { PlatformerLevel } from "./level-data.js";
import type { PlatformerActors } from "./level.js";
import type { PlatformerMotionSettings } from "./motion.js";
import { sayOnPage } from "./page.js";

/** Reads one value, and says each mistake with its path. A JSON file is not typed: it reads all. */
export type Rule = (value: unknown, path: string, say: (mistake: string) => void) => void;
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
    if (!right(value)) say(`${path} is ${show(value)}. ${fix}`);
  };
export const optional =
  (rule: Rule): Rule =>
  (value, path, say) => {
    if (value !== undefined) rule(value, path, say);
  };
export const list =
  (rule: Rule): Rule =>
  (value, path, say) => {
    if (Array.isArray(value)) value.forEach((item, i) => rule(item, `${path}.${i}`, say));
    else say(`${path} is ${show(value)}. Give a list.`);
  };
export const keys =
  (rules: Readonly<Record<string, Rule>>): Rule =>
  (value, path, say) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      say(`${path} is ${show(value)}. Give an object.`);
      return;
    }
    const given = new Map<string, unknown>(Object.entries(value));
    const known = Object.keys(rules);
    for (const key of given.keys()) {
      if (known.includes(key)) continue;
      const near = nearest(key, known);
      const fix = near ? `Did you mean ${near}?` : `The keys are: ${known.join(", ")}.`;
      say(`${path}.${key} is not known. ${fix}`);
    }
    for (const [key, rule] of Object.entries(rules)) rule(given.get(key), `${path}.${key}`, say);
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

export const finite = (value: unknown): value is number => Number.isFinite(value);
const number = must(finite, "Give a finite number.");
export const size = must((value) => finite(value) && value > 0, "Give a finite number above 0.");
export const at = must(
  (value) => Array.isArray(value) && value.length === 2 && value.every(finite),
  "Give [x, y]: two finite numbers.",
);
export const text = must((value) => typeof value === "string", "Give a text.");
export const flag = must((value) => typeof value === "boolean", "Give true or false.");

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
const readLevel = keys(rules);

/** What each value alone does not say. Read once all of them are right. */
function* between(
  level: PlatformerLevel,
  actors: Partial<PlatformerActors> = {},
  start = "level.hero.at",
): Generator<string> {
  const { blocks, platforms = [], enemies = [], coins = [], respawns = [] } = level;
  const starts = [
    [start, level.hero.at, "hero"],
    ...respawns.map((point, i) => [`level.respawns.${i}.at`, point.at, "point"] as const),
  ] as const;
  for (const [path, [x = 0, y = 0], who] of starts)
    for (const [i, { at: centre, w, h }] of blocks.entries()) {
      const [blockX = 0, blockY = 0] = centre;
      if (Math.abs(x - blockX) < w / 2 && Math.abs(y - blockY) < h / 2)
        yield `${path} is inside level.blocks.${i}. Move the ${who} out of it: +y is down.`;
    }
  for (const [name, things] of Object.entries({ platforms, enemies }))
    for (const [i, { from, to }] of things.entries())
      if (from >= to)
        yield `level.${name}.${i}.from is ${from} and its to is ${to}. Give a from that is less than to. To start the other way, give a speed below 0.`;
  // TypeScript says it first, in a game that has it.
  const players = [
    ["hero", [level.hero], "hero"],
    ["blocks", blocks, "block"],
    ["platforms", platforms, "platform"],
    ["enemies", enemies, "enemy"],
    ["coins", coins, "coin"],
    ["respawns", respawns, "respawn"],
  ] as const;
  for (const [name, things, player] of players)
    if (things.length > 0 && !actors[player])
      yield `level.${name} has no actor to play it. Give \`${player}\` in the second argument.`;
}

const MOST = 10;
/** The first mistakes, one on each line, and how many more there are. */
export function linesOf(mistakes: readonly string[]): string {
  const lines = mistakes.slice(0, MOST);
  if (mistakes.length > MOST) lines.push(`and ${mistakes.length - MOST} more.`);
  return lines.map((line) => `- ${line}`).join("\n");
}

/**
 * Throws one error with the mistakes of a level, each with its path and its fix. The page shows it.
 * `start` is the path of the place where the hero starts.
 */
export function checkLevel(
  level: PlatformerLevel,
  actors?: Partial<PlatformerActors>,
  start?: string,
): void {
  sayOnPage();
  const mistakes: string[] = [];
  readLevel(level, "level", (mistake) => mistakes.push(mistake));
  if (mistakes.length === 0) mistakes.push(...between(level, actors, start));
  if (mistakes.length === 0) return;
  const message = `The level cannot start:\n${linesOf(mistakes)}`;
  sayOnPage(message);
  throw new PlatformerError("PLATFORMER:LEVEL_INVALID", message, {
    composable: "usePlatformerLevel",
  });
}

/** The games that were told: once is enough, whatever the number of levels and visits. */
const told = new WeakSet<object>();

/** Until physics2d changes its gravity while the game runs: gwenjs/gwen#2057. */
export function sayGravity(level: PlatformerLevel): void {
  const engine = useEngine();
  if (level.gravity === undefined || told.has(engine)) return;
  told.add(engine);
  useLogger().warn(
    "A gravity in a level or a world is for the hero only. A crate, and any other dynamic body, keeps the one of physics2d: give the body a `gravityScale` to change it.",
  );
}

/** Says what loses a hero that falls: the margin, then the place where it comes back. */
export function useFallChecks(margin: number): (limit: number, at?: readonly number[]) => void {
  const logger = useLogger();
  if (!(margin >= 0))
    logger.warn(`The margin of \`useFallLimit\` is ${margin}. Give 0 or more world units.`);
  return (limit, at = []) => {
    if ((at[1] ?? limit) > limit)
      logger.warn(
        `The hero comes back at [${at.join(", ")}], under the limit of its level: ${limit}. It falls for ever. Put that place higher, or give a larger margin.`,
      );
  };
}
