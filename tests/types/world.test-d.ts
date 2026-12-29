import { defineActor } from "#gwen/actor";
import { defineScene } from "#gwen/scene";
import type { SceneSelf } from "#gwen/scene";
import { useGravity } from "@gwenjs/physics2d";
import type { BlockProps, EnemyProps, HeroProps } from "@gwenjs/platformer-2d";
import type { DoorProps, World, WorldLevel } from "@gwenjs/platformer-2d/world";
import { defineWorld, useDoor, useWorldLevel } from "@gwenjs/platformer-2d/world";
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
    const start: string = "cave";
    // @ts-expect-error the level of a door, when `start` is any text
    defineWorld({ start, levels, doors: [{ from: "cav", at, to: "forest" }] });
    const one = Math.random() > 0.5 ? cave : forest;
    const some = Math.random() > 0.5 ? { ...plain, places: { top: at } } : plain;
    const top = [{ from: "cave", at, to: "some", place: "top" }] as const;
    // @ts-expect-error a place of a level that has places sometimes
    defineWorld({ start: "some", levels: { some, cave }, doors: top });
    const same =
      Math.random() > 0.5 ? { hero, blocks: [], places: { top: at } } : { hero, blocks: [] };
    // @ts-expect-error the same, for TypeScript another type
    defineWorld({ start: "some", levels: { some: same, cave }, doors: top });
    const places = Math.random() > 0.5 ? cave.places : { ...cave.places, attic: at };
    const attic = [{ from: "cave", at, to: "cave", place: "attic" }] as const;
    // @ts-expect-error a place that is there sometimes
    defineWorld({ start: "cave", levels: { cave: { ...plain, places } }, doors: attic });
    const through = [{ from: "one", at, to: "one", place: "top" }] as const;
    // @ts-expect-error a place that one of the two levels does not have
    defineWorld({ start: "one", levels: { one }, doors: through });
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
    // @ts-expect-error `doors`
    defineWorld({ start: "cave", levels, doors: undefined });
    const none = Math.random() > 0.5 ? undefined : [{ from: "zz", at, to: "yy" }];
    // @ts-expect-error `doors`, and its names
    defineWorld({ start: "cave", levels, doors: none });
    // @ts-expect-error `spawn`
    defineWorld({ start: "cave", levels, doors: [], spawn: "cave" });
  });

  it("takes any name of a level that says no more than `WorldLevel`", () => {
    const any: WorldLevel = cave;
    defineWorld({
      start: "any",
      levels: { any },
      doors: [{ from: "any", at, to: "any", place: "x" }],
    });
  });

  it("reads a list of doors written apart", () => {
    const doors = [{ from: "cave", at, to: "forest" }];
    // @ts-expect-error TypeScript forgot its names
    defineWorld({ start: "cave", levels, doors });
    const kept = [{ from: "cave", at, to: "forest" }] as const;
    defineWorld({ start: "cave", levels, doors: kept });
  });

  it("takes a place of a level that is there sometimes, or that TypeScript knows nothing of", () => {
    const more = Math.random() > 0.5 ? { forest } : {};
    const doors = [{ from: "cave", at, to: "forest", place: "gate" }] as const;
    defineWorld({ start: "cave", levels: { cave, ...more }, doors });
    defineWorld({ start: "cave", levels: { cave, forest: JSON.parse("{}") }, doors });
  });

  it("takes a number for the name of a level", () => {
    const doors = [{ from: "1", at, to: "2", place: "gate" }] as const;
    defineWorld({ start: "1", levels: { 1: cave, 2: forest }, doors });
    // @ts-expect-error there is no level 3
    defineWorld({ start: "3", levels: { 1: cave, 2: forest }, doors });
  });

  it("takes a JSON file with no cast: TypeScript knows none of its names", () => {
    expectTypeOf(defineWorld(json)).toEqualTypeOf<World<typeof json.levels, never>>();
  });
});

describe("useWorldLevel", () => {
  const Hero = defineActor("hero", (_props: HeroProps) => ({}));
  const Block = defineActor("block", (_props: BlockProps) => ({}));
  const Enemy = defineActor("enemy", (_props: EnemyProps) => ({}));
  const Door = defineActor("door", (props: DoorProps) => useDoor(props));
  const cast = { hero: Hero, block: Block, door: Door };
  /** What GWEN gives to the factory of a scene. */
  const self: SceneSelf = { params: undefined, onEnter: () => undefined };

  it("gives the name of the level, and what a level gives", () => {
    const placed = useWorldLevel(defineWorld({ start: "cave", levels, doors: [] }), self, cast);
    expectTypeOf(placed.level).toEqualTypeOf<"cave" | "forest" | "plain">();
    expectTypeOf(placed.bounds.width).toBeNumber();
  });

  it("asks for the `self` of the scene: with no name of a level, a door would lead to the start", () => {
    const world = defineWorld({ start: "cave", levels, doors: [] });
    // @ts-expect-error `self` is forgotten
    useWorldLevel(world, cast);
    // @ts-expect-error with no `(self)` in the factory, it is the window
    useWorldLevel(world, globalThis, cast);
    // @ts-expect-error the params are not the scene
    useWorldLevel(world, self.params, cast);
    defineScene("Level", (scene) => void useWorldLevel(world, scene, cast));
    const params = { level: "forest", place: "gate" };
    useWorldLevel(world, { params }, cast);
    // @ts-expect-error the params of this scene are not the ones of a door
    useWorldLevel(world, { params: { index: 1 } }, cast);
  });

  it("names the actor that is missing", () => {
    const world = defineWorld({ start: "cave", levels, doors: [] });
    // @ts-expect-error `door`
    useWorldLevel(world, self, { hero: Hero, block: Block });
    // @ts-expect-error a door gives no path
    useWorldLevel(world, self, { ...cast, door: Enemy });
    const enemies = [{ at, from: 0, to: 9, speed: 9 }];
    const dark = defineWorld({
      start: "cave",
      levels: { cave, den: { ...plain, enemies } },
      doors: [],
    });
    // @ts-expect-error one of the levels has enemies
    useWorldLevel(dark, self, cast);
    useWorldLevel(dark, self, { ...cast, enemy: Enemy });
  });

  it("asks for `gravity` in a world that sets one, at its root or in a level", () => {
    const heavy = defineWorld({ start: "cave", gravity: 900, levels, doors: [] });
    expectTypeOf(heavy).toExtend<World>();
    // @ts-expect-error the root of the world has a gravity
    useWorldLevel(heavy, self, cast);
    useWorldLevel(heavy, self, { ...cast, gravity: useGravity });
    const moon = { ...plain, gravity: 300 };
    const night = defineWorld({ start: "cave", levels: { cave, moon }, doors: [] });
    // @ts-expect-error one of the levels has a gravity
    useWorldLevel(night, self, cast);
    useWorldLevel(night, self, { ...cast, gravity: useGravity });
    useWorldLevel({ start: "cave", levels, doors: [] } satisfies World, self, cast);
    const typed: World<typeof levels> = defineWorld({ start: "cave", levels, doors: [] });
    // @ts-expect-error this type does not say that there is no gravity
    useWorldLevel(typed, self, cast);
    const file = defineWorld({ ...json, gravity: Number("900") });
    // @ts-expect-error TypeScript knows that a JSON file has one
    useWorldLevel(file, self, cast);
  });
});
