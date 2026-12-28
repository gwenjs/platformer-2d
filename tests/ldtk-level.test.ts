// The levels of the kit, made from a project that the editor LDtk wrote.
import { describe, expect, it } from "vitest";
import { PlatformerError } from "../src/errors.js";
import { type LdtkOptions, readLevels } from "../src/ldtk/level.js";
import { ProjectError } from "../src/ldtk/project.js";
import { changed, noFile, sample } from "./support/ldtk.js";

const FILE = "platformer-1.5.3.ldtk";
const LEVEL = "Your_typical_2D_platformer";
const NONE = { Player: false, Chest: false, Mob: false, Door: false } as const;

const read = (options: LdtkOptions, text = sample(FILE)) =>
  readLevels("world.ldtk", text, noFile, options);
/** The first level of the sample, that has the hero. What is not in `entities` is left out. */
const first = (entities: LdtkOptions["entities"], text?: string, options = {}) =>
  read(
    { levels: [LEVEL], ...options, entities: { ...NONE, Player: "hero", ...entities } },
    text,
  ).get(LEVEL);
/** The text of the project, once the author changed the entities of its first level. */
const edited = (change: (entities: any[]) => void): string =>
  changed(FILE, ({ levels: [level] }) => change(level.layerInstances[0].entityInstances));
const field = (__identifier: string, __type: string, __value: unknown) => ({
  __identifier,
  __type,
  __value,
});
/** The project, with only its hero and its first `name` in the first level. This one has the fields. */
const withFields = (name: string, ...fields: ReturnType<typeof field>[]): string =>
  edited((entities) => {
    const one = entities.find(({ __identifier }) => __identifier === name);
    one.fieldInstances = fields;
    entities.splice(0, entities.length, ...new Set([entities[0], one]));
  });
const errorOf = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
};

describe("the level of an LDtk project", () => {
  it("has what the author drew, in the data of the kit", () => {
    const Mob = { as: "enemies", path: "patrol", speed: 40 } as const;
    const level = first({ Mob, Chest: "coins" }, undefined, { solid: ["dirt", "stone"] });
    expect(level).toMatchObject({
      hero: { at: [184, 196] },
      coins: [[504, 276]],
      platforms: [],
      places: {},
    });
    // The two first ones are drawn at the left of their point, the last one at its right.
    expect(level?.enemies).toEqual([
      { at: [328, 150], from: 328, to: 520, speed: 40 },
      { at: [264, 278], from: 264, to: 424, speed: 40 },
      { at: [728, 134], from: 632, to: 728, speed: -40 },
    ]);
    expect(level?.blocks.length).toBe(30);
    const area = level?.blocks.reduce((sum, { w, h }) => sum + (w * h) / 256, 0);
    expect(area).toBe(636);
  });

  it.each([
    ["its name", ["ladder"], 1],
    ["its number", [2], 1],
    ["none, as 0 is no value", [0], 0],
  ])("has the cells of a value by %s", (_name, solid, some) => {
    const { blocks = [] } = first({}, undefined, { solid }) ?? {};
    expect(Math.min(blocks.length, 1)).toBe(some);
    // One cell wide: it is a ladder.
    expect(new Set(blocks.map(({ w }) => w))).toEqual(new Set(some ? [16] : []));
  });

  it("has its cells where their layer is", () => {
    const moved = changed(FILE, ({ levels: [level] }) => {
      for (const layer of level.layerInstances) layer.__pxTotalOffsetX = 8;
    });
    const at = (text?: string) => first({}, text, { solid: ["dirt"] })?.blocks[0]?.at;
    const [x = 0, y = 0] = at() ?? [];
    expect(at(moved)).toEqual([x + 8, y]);
  });

  it("is in world units with a scale, and a speed does not change", () => {
    const Mob = { as: "enemies", path: "patrol", speed: 40 } as const;
    const level = first({ Mob, Chest: "blocks", Door: { as: "blocks" } }, undefined, {
      scale: 0.5,
    });
    expect(level?.hero.at).toEqual([92, 98]);
    expect(level?.enemies?.[0]).toEqual({ at: [164, 75], from: 164, to: 260, speed: 40 });
    expect(level?.blocks[0]).toEqual({ at: [252, 138], w: 16, h: 12 });
    const cells = first({}, undefined, { scale: 0.5, solid: ["dirt", "stone"] })?.blocks ?? [];
    expect(cells.reduce((sum, { w, h }) => sum + (w * h) / 64, 0)).toBe(636);
  });

  it("gives its settings to the hero: a field, or a number of the config", () => {
    const text = withFields("Player", field("run", "Int", 200), field("high", "Float", 410.5));
    const Player = { as: "hero", jump: "high", gravity: 900 } as const;
    expect(first({ Player }, text)?.hero).toEqual({
      at: [184, 196],
      run: 200,
      jump: 410.5,
      gravity: 900,
    });
  });

  it("gives its size and its two ends to a platform that goes up first", () => {
    const text = withFields(
      "Chest",
      field("path", "Point", { cx: 30, cy: 11 }),
      field("speed", "Int", 60),
    );
    expect(first({ Chest: "platforms" }, text)?.platforms).toEqual([
      { at: [504, 276], w: 32, h: 24, from: 180, to: 276, speed: -60, vertical: true },
    ]);
  });

  it("goes as far as the points of a path, on the two sides", () => {
    const points = [36, 25, 33].map((cx) => ({ cx, cy: 17 }));
    const text = withFields("Chest", field("path", "Array<Point>", points));
    const [enemy] = first({ Chest: { as: "enemies", speed: 10 } }, text)?.enemies ?? [];
    expect(enemy).toEqual({ at: [504, 276], from: 408, to: 584, speed: 10 });
  });

  it("gives its name to a block, if it has one", () => {
    const nameOf = (value: string | null) =>
      first({ Door: "blocks" }, withFields("Door", field("name", "String", value)))?.blocks;
    expect(nameOf("gate")).toEqual([{ at: [440, 272], w: 12, h: 32, name: "gate" }]);
    expect(nameOf(null)).toEqual([{ at: [440, 272], w: 12, h: 32 }]);
    expect(nameOf("")).toEqual([{ at: [440, 272], w: 12, h: 32 }]);
  });

  it("with no hero starts at its first place by name, in any order in the file", () => {
    const named = (turn: boolean): string =>
      edited((entities) => {
        const doors = entities.filter(({ __identifier }) => __identifier === "Door");
        ["west", "east"].forEach((name, i) => {
          doors[i].fieldInstances = [field("name", "String", name)];
        });
        if (turn) entities.reverse();
      });
    for (const turn of [false, true]) {
      const level = first({ Player: false, Door: "places" }, named(turn));
      expect(level?.hero).toEqual({ at: [568, 104] });
      expect(Object.entries(level?.places ?? {})).toEqual([
        ["east", [568, 104]],
        ["west", [440, 272]],
      ]);
    }
  });

  it("names a place as its entity when it has no field", () => {
    expect(first({ Player: "places" })?.places).toEqual({ Player: [184, 196] });
  });
});

describe("a mistake of an LDtk project", () => {
  const MOB = `${LEVEL}, Mob at [328, 160]`;
  it.each([
    [
      "a field that is not there",
      [],
      `${MOB}, field "speed": it is not there. Add it in LDtk, of type Int or Float, or name another one: speed: "…".`,
    ],
    [
      "a field of another type",
      [field("speed", "String", "9")],
      `${MOB}, field "speed": its type is String. Use Int or Float.`,
    ],
    [
      "a field that is empty",
      [field("speed", "Int", null)],
      `${MOB}, field "speed": it is empty. Give it a value in LDtk.`,
    ],
    [
      "a path with no point",
      [field("speed", "Int", 9), field("path", "Array<Point>", [])],
      `${MOB}, field "path": it goes nowhere. Draw a point in another cell.`,
    ],
    [
      "a path to its own cell",
      [field("speed", "Int", 9), field("path", "Point", { cx: 20, cy: 9 })],
      `${MOB}, field "path": it goes nowhere. Draw a point in another cell.`,
    ],
  ])("says the level, the entity and the field: %s", (_name, fields, message) => {
    expect(() => first({ Mob: "enemies" }, withFields("Mob", ...fields))).toThrow(message);
  });

  it("says the field that the config names, also for a value that can be left out", () => {
    expect(() => first({ Player: { as: "hero", run: "pace" } })).toThrow(
      `${LEVEL}, Player at [184, 208], field "pace": it is not there. Add it in LDtk, of type Int or Float, or name another one: run: "…".`,
    );
  });

  it.each([
    [
      "two heroes",
      { Player: "hero", Chest: "hero" },
      `${LEVEL}, Chest at [504, 288]: the hero is Player at [184, 208] too. Keep one.`,
    ],
    [
      "two places of the same name",
      { Door: "places" },
      `${LEVEL}, Door at [568, 128]: the place "Door" is Door at [440, 288] too. Give each one a name, in a field of type String: name: "…".`,
    ],
    [
      "no hero and no place",
      { Player: false },
      `${LEVEL}: it has no hero, and no place where one arrives. Add one of them.`,
    ],
  ] as const)("is said: %s", (_name, entities, message) => {
    expect(() => first(entities)).toThrow(message);
  });

  it("lists in one line all the entities that the config does not say", () => {
    const error = errorOf(() => read({ entities: { Player: "hero" } }));
    expect(error).toBeInstanceOf(PlatformerError);
    expect(error).toMatchObject({
      code: "PLATFORMER:LDTK_INVALID",
      docsUrl: "https://gwenjs.github.io/platformer-2d/api/errors#platformer-ldtk-invalid",
    });
    expect(String(error)).toContain(
      'world.ldtk cannot be read:\n- The config does not say what these entities are. Give each one, or paste this in `entities` to leave them out:\n  "Chest": false, "Mob": false, "Door": false,',
    );
  });

  it.each([
    [10, undefined],
    [11, "- and 1 more."],
  ])("says the ten first ones: %i of them", (count, more) => {
    const text = edited((entities) => {
      const mob = entities.find(({ __identifier }) => __identifier === "Mob");
      mob.fieldInstances = [field("speed", "Int", 9)];
      entities.splice(1, entities.length, ...Array.from({ length: count }, () => mob));
    });
    const message = String(errorOf(() => first({ Mob: "enemies" }, text)));
    expect(message.split("it is not there").length - 1).toBe(10);
    expect(message.match(/- and .*/)?.[0]).toBe(more);
  });

  it("of the file itself has the same code, and its cause", () => {
    const error = errorOf(() => read({ entities: NONE }, "{"));
    expect(error).toMatchObject({ code: "PLATFORMER:LDTK_INVALID" });
    expect(error).toHaveProperty("cause", expect.any(ProjectError));
  });

  it("that is not one of the project is left as it is", () => {
    const text = sample("SeparateLevelFiles.ldtk");
    expect(() => read({ entities: {} }, text)).toThrow(/^the project asked for/);
  });
});
