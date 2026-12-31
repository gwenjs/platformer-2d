// The doors of a world, through the real navigator, on the real WASM of physics2d.
import { defineScene, deny, onEnter, useScenes } from "#gwen/scene";
import type { SceneOptions } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Groups } from "../src/index.js";
import { defineWorld, useWorldLevel } from "../src/world.js";
import type { DoorProps, WorldLevel } from "../src/world.js";
import { levelActors, recorder } from "./support/level.js";
import { at, floor, levels, names, play, settle, stand } from "./support/levels.js";
import type { Shipped } from "./support/levels.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(async () => {
  vi.restoreAllMocks();
  await closeWorlds();
});

describe("a door", () => {
  it("leads to the place it names, in the level it names", async () => {
    const doors = [{ from: "cave", at, to: "forest", place: "gate" }] as const;
    const game = await play(defineWorld({ start: "cave", levels, doors }));
    expect(game.now()).toEqual(["cave", 0, 280]);
    expect(game.doors).toMatchObject([
      { at: [100, 270], props: { w: 40, h: 60, to: "forest", place: "gate" } },
    ]);
    await game.walk();
    expect(game.now()).toEqual(["forest", 400, 480]);
    // The settings of the level are still for its hero, and the hero is in front of the door.
    expect(game.heroes.map(({ props }) => props)).toEqual([
      { at: [0, 280], run: 200 },
      { at: [400, 480] },
    ]);
    expect(game.heroes[0]?.turn).toBeGreaterThan(game.doors[0]?.turn ?? Infinity);
    // The door is one of `cave` only, and one move was made.
    expect(game.doors).toHaveLength(1);
    expect(game.shown.map(({ level }) => level)).toEqual(["cave", "forest"]);
  });

  it("with no place, leads to the start of the hero", async () => {
    const doors = [{ from: "cave", at, w: 20, h: 100, to: "forest" }] as const;
    const game = await play(defineWorld({ start: "cave", levels, doors }));
    expect(game.doors.map(({ props }) => props)).toEqual([{ w: 20, h: 100, to: "forest" }]);
    await game.walk();
    expect(game.now()).toEqual(["forest", 0, 480]);
  });

  it("leaves no body of the old level", async () => {
    const doors = [{ from: "cave", at, to: "forest" }] as const;
    const game = await play(defineWorld({ start: "cave", levels, doors }));
    const physics = game.world.engine.inject("physics2d");
    const bodies = () =>
      [Groups.hero, Groups.ground, Groups.pickup].map(
        (groups) => physics.queryRect(0, 0, 9000, 9000, { groups }).length,
      );
    await settle(game.world);
    expect(bodies()).toEqual([1, 1, 1]);
    await game.walk();
    expect(bodies()).toEqual([1, 1, 0]);
    expect(physics.queryRect(300, 320, 400, 5, { groups: Groups.ground })).toEqual([]);
  });

  it("leads to the scene of the level, and from there back to the one of the others", async () => {
    const game = await play(
      defineWorld({
        start: "cave",
        levels,
        scenes: { castle: "Boss" },
        doors: [
          { from: "cave", at, to: "castle", place: "tower" },
          { from: "castle", at: [350, 670], to: "forest", place: "gate" },
        ],
      }),
    );
    await game.walk();
    expect(game.scenes.current).toBe("Boss");
    expect(game.now()).toEqual(["castle", 250, 680]);
    await game.walk();
    expect(game.scenes.current).toBe("Level");
    expect(game.now()).toEqual(["forest", 400, 480]);
  });
});

describe("the level of a scene", () => {
  const doors = [{ from: "cave", at, to: "forest", place: "gate" }] as const;
  const world = defineWorld({ start: "cave", levels, scenes: { castle: "Boss" }, doors });

  it("that has its own level, entered by hand, is this level", async () => {
    const game = await play(world);
    await game.scenes.replace("Boss");
    expect(game.now()).toEqual(["castle", 0, 680]);
  });

  it("is still there after a `back()` from another scene", async () => {
    const game = await play(world);
    await game.walk();
    await game.scenes.push("Shop");
    await game.scenes.back();
    expect(game.now()).toEqual(["forest", 400, 480]);
  });

  it("is the start of the world after a scene that clears the history", async () => {
    const game = await play(world);
    await game.walk();
    await game.scenes.push("Shop");
    await game.scenes.replace("Shop", undefined, { clearHistory: true });
    await game.scenes.replace("Level");
    expect(game.now()).toEqual(["cave", 0, 280]);
  });

  it.each([
    ["other levels", { forest: levels.forest }],
    ["the same levels", levels],
  ])("is the start of the other world, when it has %s", async (_what, theirs) => {
    const other = defineWorld({ start: "forest", levels: theirs, doors: [] });
    let next = false;
    const { engine } = await openWorld();
    const { hero, block } = levelActors();
    const cast = { hero: hero.actor, block: block.actor, door: recorder<DoorProps>("door").actor };
    const shown: string[] = [];
    const Level = defineScene("Level", (self) => {
      shown.push(useWorldLevel(next ? other : world, self, cast).level);
    });
    await startScenes(engine, (registry) => registry.register(Level), "Level");
    next = true;
    await engine.run(() => useScenes()).replace("Level");
    expect(shown).toEqual(["cave", "forest"]);
  });

  it("is the one that a move by hand names, at its place", async () => {
    const game = await play(world);
    await game.scenes.replace("Level", { level: "forest", place: "gate" });
    expect(game.now()).toEqual(["forest", 400, 480]);
    await game.scenes.replace("Level", { level: "forest" });
    expect(game.now()).toEqual(["forest", 0, 480]);
    await game.scenes.push("Boss", { place: "tower" });
    expect(game.now()).toEqual(["castle", 250, 680]);
  });

  it.each([undefined, {}])("is the start for a move by hand with the params %o", async (params) => {
    const game = await play(world);
    await game.walk();
    await game.scenes.replace("Level", params);
    expect(game.now()).toEqual(["cave", 0, 280]);
  });

  it("is the one of its own entry after a `back()` to the same scene", async () => {
    const game = await play(world);
    await game.scenes.push("Level", { level: "forest", place: "gate" });
    await game.scenes.push("Level", { level: "forest" });
    const seen = [game.now()];
    for (let i = 0; i < 2; i += 1) {
      await game.scenes.back();
      seen.push(game.now());
    }
    expect(seen).toEqual([
      ["forest", 0, 480],
      ["forest", 400, 480],
      ["cave", 0, 280],
    ]);
  });

  it.each(["name", "scene"])(
    "is still there after a save, until one changes its %s",
    async (what) => {
      const mine: Shipped = { ...levels };
      const scenes: Record<string, string> = {};
      const game = await play({ start: "cave", levels: mine, doors: [], scenes });
      await game.scenes.replace("Level", { level: "forest", place: "gate" });
      await game.save();
      expect(game.now()).toEqual(["forest", 400, 480]);
      if (what === "name") mine.forest = undefined;
      else scenes["forest"] = "Boss";
      await game.save();
      await game.save();
      expect(names(game)).toEqual(["cave", "forest", "forest", "cave", "cave"]);
    },
  );

  it.each([
    ["place", { level: "forest", place: "gate" }, ["forest", 0, 480]],
    ["name", { level: "forest", place: "gate" }, ["cave", 0, 280]],
    ["scene", { level: "forest", place: "gate" }, ["cave", 0, 280]],
    ["start", { place: "gate" }, ["forest", 0, 480]],
  ])(
    "after a save that changes its %s, comes back when a move fails, and with `back()`",
    async (what, params, start) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const forest = { ...levels.forest, places: {} };
      // The start has a place of the same name: it is not the one that the hero came to.
      const cave = { ...levels.cave, places: { gate: [200, 280] } };
      const scenes: Record<string, string> = {};
      const mine = { start: "cave", levels: { ...levels, cave }, doors: [], scenes };
      const game = await play(mine);
      await game.scenes.replace("Level", params);
      if (what === "place" || what === "start") Object.assign(mine.levels, { forest });
      if (what === "name") Object.assign(mine.levels, { forest: undefined });
      if (what === "scene") scenes["forest"] = "Boss";
      if (what === "start") mine.start = "forest";
      await game.save();
      const names = JSON.stringify({ scene: "Level", ...params });
      expect(warn.mock.calls.flat().join("\n")).toContain(
        `After a save, nothing is at ${names}. The scene plays "${start[0]}".`,
      );
      await expect(game.scenes.replace("Level", { level: "attic" })).rejects.toThrow("attic");
      expect(game.now()).toEqual(start);
      await game.scenes.push("Shop");
      await game.scenes.back();
      expect(game.now()).toEqual(start);
    },
  );

  it("is checked at each move, for a game that gives the same params twice", async () => {
    const game = await play(world);
    const params = { level: "castle" };
    await game.scenes.replace("Boss", params);
    const code = "PLATFORMER:WORLD_MOVE";
    await expect(game.scenes.replace("Level", params)).rejects.toMatchObject({ code });
    expect(game.now()).toEqual(["castle", 0, 680]);
  });

  it("is still there after a save that changes the name of its place, from its start", async () => {
    const mine: Shipped = { ...levels };
    const game = await play({ start: "cave", levels: mine, doors: [] });
    await game.scenes.replace("Level", { level: "forest", place: "gate" });
    const places = { way: [400, 480] };
    Object.assign(mine, { forest: { ...levels.forest, places } });
    await game.save();
    game.shown.at(-1)?.restart();
    await settle(game.world);
    expect(game.now()).toEqual(["forest", 0, 480]);
  });

  it.each(["factory", "onEnter"])("comes back when the %s of the next one throws", async (when) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const burn = (): never => {
      throw new Error("the castle burns");
    };
    const next = [...doors, { from: "forest", at: [500, 470], to: "castle" }] as const;
    const game = await play(defineWorld({ start: "cave", levels, doors: next }), {
      onBuild: (level) => {
        if (level !== "castle") return;
        if (when === "factory") burn();
        else onEnter(burn);
      },
    });
    await game.walk();
    expect(game.now()).toEqual(["forest", 400, 480]);
    await game.walk();
    expect(game.now()).toEqual(["forest", 400, 480]);
    expect(error.mock.calls.flat().join("\n")).toContain("The way to castle failed.");
  });

  it("that sleeps in a scene with `keepAlive` wakes with its doors, once", async () => {
    const game = await play(world, { level: { keepAlive: true } });
    await game.world.advance(1);
    await game.scenes.push("Shop");
    await game.scenes.back();
    await settle(game.world);
    expect([game.shown.length, game.doors.length, game.heroes.length]).toEqual([1, 1, 1]);
    await game.walk();
    expect(game.now()).toEqual(["forest", 400, 480]);
  });

  it("has the same bounds whatever the way in: its start and its places are in them", async () => {
    const tall = {
      hero: { at: [-900, 0] },
      places: { gate: [0, -700], well: [1500, 0] },
      blocks: [floor(500)],
    };
    const through = async (place?: "gate") => {
      const door = { from: "cave", at, to: "tall", ...(place && { place }) } as const;
      // A door in a pit is not in the box of its level.
      const pit = { from: "tall", at: [0, 900], to: "cave" } as const;
      const all = { ...levels, tall };
      const game = await play(defineWorld({ start: "cave", levels: all, doors: [door, pit] }));
      await game.walk();
      return game.shown.at(-1);
    };
    const [start, gate] = [await through(), await through("gate")];
    const bounds = { x: -900, y: -700, width: 2400, height: 1240 };
    expect([start?.bounds, gate?.bounds]).toEqual([bounds, bounds]);
    const { y = 0, height = 0, ...sides } = start?.cameraBounds ?? {};
    expect(sides).toEqual({ x: -900, width: 2400 });
    expect([y + height, y < -100_000]).toEqual([540, true]);
    expect(gate?.cameraBounds).toEqual(start?.cameraBounds);
  });
});

describe("a move that the world does not know", () => {
  const doors = [
    { from: "cave", at, to: "castle", place: "tower" },
    { from: "castle", at: [350, 670], to: "forest" },
  ] as const;
  const world = defineWorld({ start: "cave", levels, scenes: { castle: "Boss" }, doors });

  it.each([
    ["a level that is not there", { level: "attic" }, 'The world has no level "attic".'],
    ["a level that is no text", { level: 3 }, 'The world has no level "3".'],
    [
      "a place that is not there",
      { level: "forest", place: "well" },
      'The level "forest" has no place "well".',
    ],
    [
      "a level with a scene of its own",
      { level: "castle" },
      'The level "castle" is for the scene "Boss", and the scene "Level" was asked for it.',
    ],
  ])("by hand, to %s, is refused: the level starts again", async (_what, params, message) => {
    const game = await play(world);
    game.hold.x = 1;
    await game.world.advance(10);
    game.hold.x = 0;
    expect(game.now()[1]).toBeGreaterThan(10);
    await expect(game.scenes.replace("Level", params)).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining(message),
    });
    expect(game.now()).toEqual(["cave", 0, 280]);
  });

  it("a door that is refused leaves nothing for the next move", async () => {
    let open = false;
    const boss: SceneOptions = { canEnter: () => (open ? true : deny()) };
    const game = await play(world, { boss });
    await game.walk();
    expect(game.now()[0]).toBe("cave");
    open = true;
    await game.scenes.replace("Boss");
    // The start of `castle`, and not the tower of the door.
    expect(game.now()).toEqual(["castle", 0, 680]);
  });

  it("a door of one engine is nothing for another one", async () => {
    let answer: (value: true) => void = () => undefined;
    const waiting = new Promise<true>((resolve) => (answer = resolve));
    const one = await play(world, { boss: { canEnter: () => waiting } });
    const two = await play(world);
    await one.walk();
    expect(one.scenes.current).toBe("Level");
    await two.scenes.replace("Boss");
    expect(two.now()).toEqual(["castle", 0, 680]);
    answer(true);
    await settle(one.world);
    expect(one.now()).toEqual(["castle", 250, 680]);
  });
});

describe("a level of a JSON file with a mistake in its hero", () => {
  /** As a file that nobody typed. */
  const wrong = (hero: unknown): Record<string, WorldLevel> => {
    const { forest } = levels;
    return { cave: levels.cave, forest: Object.assign({ ...forest }, { hero }) };
  };

  it.each([
    ["no hero", undefined, "level.hero is undefined. Give an object."],
    ["a list", [0, 280], "level.hero is [0, 280]. Give an object."],
  ])("%s: the start says its path and its fix", async (_what, hero, line) => {
    const world = defineWorld({ start: String("forest"), levels: wrong(hero), doors: [] });
    await expect(play(world)).rejects.toMatchObject({
      code: "PLATFORMER:LEVEL_INVALID",
      message: expect.stringContaining(line),
    });
  });

  it.each([
    ["no hero", undefined, "level.hero is undefined. Give an object."],
    ["a wrong start", { at: "x" }, 'level.hero.at is "x". Give [x, y]: two finite numbers.'],
  ])("%s behind a door with a place: the hero stays, and it is said", async (_what, hero, line) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const game = await play({
      start: "cave",
      levels: wrong(hero),
      doors: [{ from: "cave", at, to: "forest", place: "gate" }],
    });
    await game.walk();
    expect(game.now()[0]).toBe("cave");
    const message = expect.stringContaining(line);
    expect(error.mock.calls.flat()).toContainEqual(
      expect.objectContaining({ error: expect.objectContaining({ message }) }),
    );
  });
});

it.each(["gate", ""])(
  "a door that leads into a block: the error names its place, %o",
  async (place) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const forest = { ...levels.forest, places: { ...levels.forest.places, [place]: [400, 510] } };
    const doors = [{ from: "cave", at, to: "forest", place }];
    const game = await play({ start: "cave", levels: { ...levels, forest }, doors });
    await game.walk();
    expect(game.now()[0]).toBe("cave");
    const message = expect.stringContaining(
      `[useWorldLevel()] The level cannot start:\n- level.places.${place} is inside level.blocks.0. Move the place up by 10 or more: +y is down.`,
    );
    expect(error.mock.calls.flat()).toContainEqual(
      expect.objectContaining({ error: expect.objectContaining({ message }) }),
    );
  },
);

it("after a hurt, the hero comes back where the door led it, then at the point it touched", async () => {
  const game = await play(
    defineWorld({
      start: "cave",
      levels: { ...levels, forest: { ...levels.forest, respawns: [{ at: [500, stand(500)] }] } },
      doors: [{ from: "cave", at, to: "forest", place: "gate" }],
    }),
  );
  await game.walk();
  game.respawn();
  await settle(game.world);
  expect(game.now()).toEqual(["forest", 400, 480]);
  game.hold.x = 1;
  await game.world.advance(60);
  game.hold.x = 0;
  expect(game.now()[1]).toBeGreaterThan(600);
  game.respawn();
  await settle(game.world);
  expect(game.now()).toEqual(["forest", 500, 480]);
});

describe("two moves at once", () => {
  const first = { from: "cave", at: [80, 270], w: 20, to: "castle", place: "tower" } as const;
  const second = { from: "cave", at: [160, 270], w: 20, to: "forest", place: "gate" } as const;
  const scenes = { castle: "Boss" };
  /** A guard that says yes at once, then waits for `answer` once `wait` was called. */
  const slow = () => {
    let verdict: Promise<true> | true = true;
    let answer: (value: true) => void = () => undefined;
    const wait = () => (verdict = new Promise((resolve) => (answer = resolve)));
    return { canEnter: () => verdict, wait, answer: () => answer(true) };
  };
  const fails = (level: string) => {
    if (level === "castle") {
      onEnter(() => {
        throw new Error("the castle burns");
      });
    }
  };

  it.each([
    ["one scene for all the levels", undefined],
    ["a scene for the first one", scenes],
  ])("two doors, %s: one after the other, each at its place", async (_what, scenes) => {
    const guard = slow();
    const doors = [first, second] as const;
    const world = defineWorld({ start: "cave", levels, doors, ...(scenes && { scenes }) });
    const { canEnter } = guard;
    const game = await play(world, { level: { canEnter }, boss: { canEnter } });
    guard.wait();
    await game.walk(2);
    guard.answer();
    await settle(game.world);
    await settle(game.world);
    expect(names(game)).toEqual(["cave", "castle", "forest"]);
    expect(game.heroes.map(({ at }) => at)).toEqual([
      [0, 280],
      [250, 680],
      [400, 480],
    ]);
  });

  it("two doors touched in the same step: the last one asked is the one", async () => {
    const both = [first, { ...second, at: first.at }] as const;
    const game = await play(defineWorld({ start: "cave", levels, scenes, doors: both }));
    await game.walk(2);
    expect(game.now()).toEqual(["forest", 400, 480]);
    expect(names(game)).toEqual(["cave", "forest"]);
  });

  it.each([
    ["a door", [first, second], 2],
    ["a move by hand", [second], 1],
  ] as const)(
    "%s fails while a door waits: the old level is back, then the door is right",
    async (what, doors, count) => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const guard = slow();
      const world = defineWorld({ start: "cave", levels, scenes, doors });
      const game = await play(world, { boss: { canEnter: guard.canEnter }, onBuild: fails });
      guard.wait();
      const byHand = what === "a move by hand" ? game.scenes.replace("Boss") : Promise.reject();
      const failed = expect(byHand).rejects.toThrow();
      await game.walk(count);
      guard.answer();
      await settle(game.world);
      await settle(game.world);
      await failed;
      expect(names(game)).toEqual(["cave", "castle", "cave", "forest"]);
      expect(game.now()).toEqual(["forest", 400, 480]);
    },
  );

  it("a door whose level does not load: the old level is back, and one error is said", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let broken = false;
    const preload = () => (broken ? Promise.reject(new Error("no picture")) : undefined);
    // Two doors at one place, as two heroes in one door.
    const world = defineWorld({ start: "cave", levels, doors: [first, first] });
    const game = await play(world, { level: { preload } });
    broken = true;
    await game.walk(2);
    broken = false;
    expect(names(game)).toEqual(["cave", "castle", "cave"]);
    expect(game.now()).toEqual(["cave", 0, 280]);
    const said = error.mock.calls.flat().join("\n");
    expect(said.match(/The way to castle failed/g)).toHaveLength(1);
  });

  it("a scene that fails over a level that sleeps is nothing for the next door", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const world = defineWorld({ start: "cave", levels, scenes, doors: [second] });
    const game = await play(world, { level: { keepAlive: true }, onBuild: fails });
    await game.world.advance(1);
    await expect(game.scenes.push("Boss")).rejects.toThrow("the castle burns");
    await game.walk();
    expect(game.now()).toEqual(["forest", 400, 480]);
  });

  it("a level that does not load while a door waits: the door is right", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const guard = slow();
    let load: () => Promise<void> | undefined = () => undefined;
    let fail: (error: Error) => void = () => undefined;
    const world = defineWorld({ start: "cave", levels, doors: [first, second] });
    const level = { canEnter: guard.canEnter, preload: () => load() };
    const game = await play(world, { level });
    guard.wait();
    load = () => new Promise((_resolve, reject) => (fail = reject));
    await game.walk(2);
    guard.answer();
    await settle(game.world);
    load = () => undefined;
    fail(new Error("no picture"));
    await settle(game.world);
    await settle(game.world);
    expect(names(game)).toEqual(["cave", "castle", "cave", "forest"]);
    expect(game.now()).toEqual(["forest", 400, 480]);
  });

  it("a menu that fails to open while a door waits is nothing for the door", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const game = await play(defineWorld({ start: "cave", levels, doors: [second] }));
    let open: () => void = () => undefined;
    game.world.engine.hooks.hook("scene:preload", ({ to }) =>
      to === "Menu" ? new Promise<void>((resolve) => (open = resolve)) : undefined,
    );
    const menu = expect(game.scenes.push("Menu")).rejects.toThrow("no menu");
    await game.walk();
    open();
    await menu;
    await settle(game.world);
    expect(names(game)).toEqual(["cave", "forest"]);
  });

  it("a move by hand to the scene of a door that waits: each at its own level", async () => {
    const guard = slow();
    const world = defineWorld({ start: "cave", levels, doors: [second] });
    const game = await play(world, { level: { canEnter: guard.canEnter } });
    guard.wait();
    const byHand = game.scenes.replace("Level", { level: "castle" });
    await game.walk();
    guard.answer();
    await byHand;
    await settle(game.world);
    await settle(game.world);
    expect(names(game)).toEqual(["cave", "castle", "forest"]);
    expect(game.now()).toEqual(["forest", 400, 480]);
  });
});

// In dev, `defineWorld` says it first. Here it did not read the world, as in a shipped game.
describe("a level that is not in this build", () => {
  it("as the start: the error names it", async () => {
    const game = play({ start: "attic", levels, doors: [] });
    await expect(game).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining('The world has no level "attic".'),
    });
  });

  it("behind a door: the error names it, and the hero stays in its level", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const game = await play({
      start: "cave",
      levels,
      doors: [{ from: "cave", at, to: "attic" }],
    });
    await game.walk();
    expect(game.now()[0]).toBe("cave");
    const said = expect.stringContaining('The world has no level "attic".');
    expect(error.mock.calls.flat()).toContainEqual(
      expect.objectContaining({ error: expect.objectContaining({ message: said }) }),
    );
  });
});

describe("useWorldLevel", () => {
  const { hero, block } = levelActors();
  const cast = { hero: hero.actor, block: block.actor, door: recorder<DoorProps>("door").actor };
  const world = defineWorld({ start: "cave", levels, doors: [], scene: "Play" });
  const enter = async (name: string) => {
    const { engine } = await openWorld();
    const scene = defineScene(name, (self) => void useWorldLevel(world, self, cast));
    await startScenes(engine, (registry) => registry.register(scene), name);
    return engine.run(() => useScenes().current);
  };

  it("in a scene that no level is for, says what to write", async () => {
    expect(await enter("Play")).toBe("Play");
    await expect(enter("Main")).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining('No level of the world is for the scene "Main".'),
    });
    await expect(enter("Main")).rejects.toThrow(
      'Write `scene: "Main"` in `defineWorld`, or `scenes` for one level only.',
    );
  });

  // TypeScript refuses them, and the dev server does not run TypeScript.
  it.each([
    ["the window, with no `(self)` in the factory", [world, globalThis, cast]],
    ["no `self`", [world, cast]],
    ["nothing", [world]],
  ])("with %s, says what to write as soon as the game starts", async (_what, given) => {
    const { engine } = await openWorld();
    const untyped: (...given: unknown[]) => void = (...all) =>
      void Reflect.apply(useWorldLevel, undefined, all);
    const scene = defineScene("Play", () => untyped(...given));
    const started = startScenes(engine, (registry) => registry.register(scene), "Play");
    await expect(started).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining(
        'The scene "Play" does not give its `self` to `useWorldLevel`.',
      ),
    });
  });

  it("outside a scene, names itself", async () => {
    const { engine } = await openWorld();
    const call = () => engine.run(() => useWorldLevel(world, { params: undefined }, cast));
    expect(call).toThrow(expect.objectContaining({ code: "CORE:OUTSIDE_SCENE_CONTEXT" }));
    expect(call).toThrow(/useWorldLevel/);
  });
});
