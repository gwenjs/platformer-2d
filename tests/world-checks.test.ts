// What dev says of a world that a JSON file got wrong.
import { describe, expect, it } from "vitest";
import { defineWorld } from "../src/world.js";
import type { WorldLevel } from "../src/world.js";
import json from "./fixtures/world.json";

type Json = typeof json;
/** The lines of the error, for the world of the file with some keys changed. */
function mistakes(
  change: Partial<
    Record<
      keyof Json | "scene" | "scenes" | "keep" | "fall" | "door" | "gravity" | "gravty",
      unknown
    >
  >,
) {
  const world: Json = Object.assign({}, json, change);
  try {
    defineWorld(world);
  } catch (error) {
    expect(error).toMatchObject({ code: "PLATFORMER:WORLD_INVALID" });
    const lines = error instanceof Error ? error.message.match(/^- .*$/gm) : null;
    return (lines ?? []).map((line) => line.slice(2));
  }
  return [];
}
const [door] = json.doors;
const { cave, forest } = json.levels;
const doors = (change: object) => ({ doors: [{ ...door, ...change }] });
const LEVELS = "The levels are: cave, forest.";
/** Levels that all look like each other. */
const numbered = (start: string) => ({ start, levels: { level1: cave, level2: cave }, doors: [] });
const NUMBERED = "The levels are: level1, level2.";
const POINT = "Give [x, y]: two finite numbers.";
const FALL = "Give 0 or more world units, or false.";
const ABOVE = "Give a finite number above 0.";

describe("a world in JSON", () => {
  it("that is right starts, with no door too", () => {
    expect(mistakes({})).toEqual([]);
    expect(mistakes({ doors: [] })).toEqual([]);
    expect(mistakes({ levels: { cave: { ...cave, places: undefined }, forest } })).toEqual([]);
    expect(mistakes(doors({ place: undefined, w: 0.5, h: 1 }))).toEqual([]);
    expect(mistakes({ keep: {} })).toEqual([]);
    expect(mistakes({ gravity: 400 })).toEqual([]);
    expect(mistakes({ keep: { coins: false } })).toEqual([]);
    for (const fall of [0, 50, true, false, undefined])
      expect(mistakes({ fall, levels: { cave: { ...cave, fall }, forest } })).toEqual([]);
    expect(mistakes({ scene: "Play", scenes: { forest: "Boss" } })).toEqual([]);
  });

  it.each([
    ["the start", { start: "cav" }, 'world.start is "cav". Did you mean cave?'],
    ["a far name", { start: "moon" }, `world.start is "moon". ${LEVELS}`],
    ["one of many near names", numbered("level3"), `world.start is "level3". ${NUMBERED}`],
    ["a name of any object", { start: "toString" }, `world.start is "toString". ${LEVELS}`],
    ["no start", { start: undefined }, "world.start is undefined. Give a text."],
    ["a scene", { scene: 3 }, "world.scene is 3. Give a text."],
    ["its own scene", { scenes: { cave: 3 } }, "world.scenes.cave is 3. Give a text."],
    [
      "the level of a scene",
      { scenes: { castle: "Boss" } },
      `A key of world.scenes is "castle". ${LEVELS}`,
    ],
    ["the scenes", { scenes: ["Boss"] }, 'world.scenes is ["Boss"]. Give an object.'],
    ["what stays", { keep: ["coins"] }, 'world.keep is ["coins"]. Give an object.'],
    ["if coins stay", { keep: { coins: "no" } }, 'world.keep.coins is "no". Give true or false.'],
    ["a key of it", { keep: { coin: true } }, "world.keep.coin is not known. Did you mean coins?"],
    ["how far a hero falls", { fall: -1 }, `world.fall is -1. ${FALL}`],
    [
      "the one of a level",
      { levels: { cave: { ...cave, fall: "no" }, forest } },
      `world.levels.cave.fall is "no". ${FALL}`,
    ],
    ["a setting", { gravity: "400" }, 'world.gravity is "400". Give a finite number.'],
    ["its name", { gravty: 400 }, "world.gravty is not known. Did you mean gravity?"],
    ["a key", { door: [] }, "world.door is not known. Did you mean doors?"],
    [
      "the level of a door",
      doors({ from: "cav" }),
      'world.doors.0.from is "cav". Did you mean cave?',
    ],
    [
      "no level of a door",
      doors({ from: undefined }),
      "world.doors.0.from is undefined. Give a text.",
    ],
    ["no way out", doors({ to: undefined }), "world.doors.0.to is undefined. Give a text."],
    ["where it leads", doors({ to: "forst" }), 'world.doors.0.to is "forst". Did you mean forest?'],
    ["its place", doors({ place: "gat" }), 'world.doors.0.place is "gat". Did you mean gate?'],
    [
      "a place of another level",
      doors({ to: "cave" }),
      'world.doors.0.place is "gate". The places of cave are: none.',
    ],
    ["its key", doors({ plac: "gate" }), "world.doors.0.plac is not known. Did you mean place?"],
    ["its centre", doors({ at: [1] }), `world.doors.0.at is [1]. ${POINT}`],
    ["its width", doors({ w: 0 }), `world.doors.0.w is 0. ${ABOVE}`],
    ["its height", doors({ h: "60" }), `world.doors.0.h is "60". ${ABOVE}`],
    ["a door", { doors: ["cave"] }, 'world.doors.0 is "cave". Give an object.'],
    ["the doors", { doors: undefined }, "world.doors is undefined. Give a list."],
    ["the levels", { levels: undefined }, "world.levels is undefined. Give an object."],
    ["a level", { levels: { cave: 1, forest } }, "world.levels.cave is 1. Give an object."],
    [
      "the places",
      { levels: { cave: { ...cave, places: [[1, 2]] }, forest } },
      "world.levels.cave.places is [[1, 2]]. Give an object.",
    ],
    [
      "a place",
      { levels: { cave, forest: { ...forest, places: { gate: [300, null] } } } },
      `world.levels.forest.places.gate is [300, null]. ${POINT}`,
    ],
  ])("names %s and the fix", (_what, change, line) => {
    expect(mistakes(change)).toEqual([line]);
  });

  it("gives all the mistakes at once, ten lines at most", () => {
    expect(mistakes({ start: "cav", ...doors({ from: "cav", place: "gat" }) })).toHaveLength(3);
    const lines = mistakes({ doors: Array.from({ length: 12 }, () => ({ ...door, w: 0 })) });
    expect(lines).toHaveLength(11);
    expect(lines.at(-1)).toBe("and 2 more.");
  });
});

it("a level that is `undefined` is not in this build: only the way to it is refused", () => {
  const more: { attic?: WorldLevel | undefined } = { attic: undefined };
  const levels = { cave, ...more };
  const world = { start: "cave", levels, doors: [] };
  expect(defineWorld(world)).toBe(world);
  // Nothing reads what it holds.
  const holds = { doors: [{ from: "attic", at: [0, 0], to: "cave" }], scenes: { attic: "Boss" } };
  expect(() => defineWorld({ ...world, ...holds })).not.toThrow();
  const doors = [{ from: "cave", at: [0, 0], to: "attic" }];
  expect(() => defineWorld({ ...world, doors })).toThrow(
    'world.doors.0.to is "attic". The levels are: cave.',
  );
});
