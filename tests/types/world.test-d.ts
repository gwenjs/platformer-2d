import type { World, WorldLevel } from "@gwenjs/platformer-2d/world";
import { defineWorld } from "@gwenjs/platformer-2d/world";
import { describe, expectTypeOf, it } from "vitest";
import json from "../fixtures/world.json";

const hero = { at: [0, 0] };
const cave = { hero, blocks: [], places: { top: [9, 9] } } satisfies WorldLevel;
const forest = { hero, blocks: [], places: { gate: [1, 2], well: [3, 4] } } satisfies WorldLevel;
const plain = { hero, blocks: [] } satisfies WorldLevel;
const levels = { cave, forest, plain };
const at = [0, 0];

describe("defineWorld", () => {
  it("takes the levels, the doors between them and their scenes", () => {
    const world = defineWorld({
      start: "cave",
      levels,
      doors: [
        { from: "cave", at, to: "forest", place: "gate" },
        { from: "forest", at, w: 9, h: 9, to: "plain" },
      ],
      scene: "Play",
      scenes: { forest: "Boss" },
    });
    expectTypeOf(world).toExtend<World>();
    expectTypeOf(world.levels).not.toBeAny();
    defineWorld({ start: "cave", levels, doors: [] });
  });

  it("refuses a name that is not there", () => {
    // @ts-expect-error the start
    defineWorld({ start: "cav", levels, doors: [] });
    // @ts-expect-error the level of a door
    defineWorld({ start: "cave", levels, doors: [{ from: "cav", at, to: "forest" }] });
    // @ts-expect-error the level it leads to
    defineWorld({ start: "cave", levels, doors: [{ from: "cave", at, to: "forst" }] });
    const from = "cave";
    // @ts-expect-error the place
    defineWorld({ start: "cave", levels, doors: [{ from, at, to: "forest", place: "gat" }] });
    // @ts-expect-error a place of another level
    defineWorld({ start: "cave", levels, doors: [{ from, at, to: "forest", place: "top" }] });
    // @ts-expect-error a level with no place
    defineWorld({ start: "cave", levels, doors: [{ from, at, to: "plain", place: "gate" }] });
    // @ts-expect-error the level that has its own scene
    defineWorld({ start: "cave", levels, doors: [], scenes: { castle: "Boss" } });
  });

  it("refuses a door with a key too many, or one that misses", () => {
    defineWorld({
      start: "cave",
      levels,
      // @ts-expect-error `plac`
      doors: [{ from: "cave", at, to: "forest", plac: "gate" }],
    });
    // @ts-expect-error `at`
    defineWorld({ start: "cave", levels, doors: [{ from: "cave", to: "forest" }] });
    // @ts-expect-error `doors`
    defineWorld({ start: "cave", levels });
    // @ts-expect-error `spawn`
    defineWorld({ start: "cave", levels, doors: [], spawn: "cave" });
  });

  it("takes a JSON file with no cast: TypeScript knows none of its names", () => {
    expectTypeOf(defineWorld(json)).toEqualTypeOf<World<typeof json.levels>>();
  });
});
