// The doors of a world, through the real navigator, on the real WASM of physics2d.
import { defineScene, deny, onEnter, useScenes } from "#gwen/scene";
import type { SceneOptions } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import type { GwenSceneNavigator } from "@gwenjs/schema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Groups } from "../src/index.js";
import type { HeroProps, PlacedLevel } from "../src/index.js";
import { defineWorld, useDoor, useWorldLevel } from "../src/world.js";
import type { DoorProps, World as Levels, WorldLevel } from "../src/world.js";
import { HERO } from "./support/hero.js";
import { levelActors, recorder } from "./support/level.js";
import type { Made } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(async () => {
  vi.restoreAllMocks();
  await closeWorlds();
});

/** The floor of a level: its top is at `y`, so a hero stands at `y - 20`. */
const floor = (y: number) => ({ at: [300, y + 20], w: 800, h: 40 });
const stand = (y: number) => y - HERO.h / 2;
const cave = { hero: { at: [0, stand(300)], run: 200 }, blocks: [floor(300)] };
const forest = {
  hero: { at: [0, stand(500)] },
  places: { gate: [400, stand(500)] },
  blocks: [floor(500)],
};
const castle = {
  hero: { at: [0, stand(700)] },
  places: { tower: [250, stand(700)] },
  blocks: [floor(700)],
};
const levels = { cave, forest, castle } satisfies Record<string, WorldLevel>;
/** The hero of `cave` walks to it in half a second. */
const at = [100, 270];

interface Shown extends PlacedLevel {
  readonly level: string;
}
interface Game {
  readonly world: World;
  readonly scenes: GwenSceneNavigator;
  readonly hold: { x: number; jump: boolean };
  readonly doors: readonly Made<DoorProps>[];
  readonly heroes: readonly Made<HeroProps>[];
  /** The levels that the factories made, in their order. */
  readonly shown: readonly Shown[];
  /** The level on the screen: its name, and where its hero is. */
  now(): readonly [level: string, x: number, y: number];
  /** Holds right until the hero went through a door, and lets the move end. */
  walk(): Promise<void>;
}

/** A game with a scene `Level`, a scene `Boss` and a scene `Shop` with no level. */
async function play(
  levelsOf: Levels<typeof levels>,
  options: { level?: SceneOptions; boss?: SceneOptions; onBuild?: (level: string) => void } = {},
): Promise<Game> {
  const world = await openWorld();
  const { hold, hero, block } = levelActors();
  const door = recorder<DoorProps>("door", (props) => useDoor(props));
  const shown: Shown[] = [];
  const factory = () => {
    const placed = useWorldLevel(levelsOf, {
      hero: hero.actor,
      block: block.actor,
      door: door.actor,
    });
    shown.push(placed);
    options.onBuild?.(placed.level);
  };
  await startScenes(
    world.engine,
    (registry) => {
      registry.register(defineScene("Level", factory, options.level));
      registry.register(defineScene("Boss", factory, options.boss));
      registry.register(defineScene("Shop", () => undefined));
    },
    "Level",
  );
  const now = () => {
    const last = shown.at(-1);
    if (last === undefined) throw new Error("no level");
    const { x, y } = world.at(last.hero.entityId);
    return [last.level, Math.round(x), Math.round(y)] as const;
  };
  return {
    world,
    scenes: world.engine.run(() => useScenes()),
    hold,
    doors: door.made,
    heroes: hero.made,
    shown,
    now,
    async walk() {
      let through = 0;
      const stop = world.engine.hooks.hook("platformer:door", () => void (through += 1));
      hold.x = 1;
      for (let i = 0; i < 120 && through === 0; i += 1) await world.advance(1);
      hold.x = 0;
      stop();
      expect(through).toBe(1);
      await settle(world);
    },
  };
}
/** Lets the navigator end what was asked, and the physics make a step of it. */
async function settle(world: World): Promise<void> {
  for (let i = 0; i < 10; i += 1) await world.advance(1);
}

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

  it("is the start of the world after another scene took its place", async () => {
    const game = await play(world);
    await game.walk();
    await game.scenes.replace("Shop");
    await game.scenes.replace("Level");
    expect(game.now()).toEqual(["cave", 0, 280]);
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
      const all = { ...levels, tall };
      const game = await play(defineWorld({ start: "cave", levels: all, doors: [door] }));
      await game.walk();
      return game.shown.at(-1)?.bounds;
    };
    const bounds = { x: -900, y: -700, width: 2400, height: 1240 };
    expect([await through(), await through("gate")]).toEqual([bounds, bounds]);
  });
});

describe("a move that the world does not know", () => {
  const doors = [
    { from: "cave", at, to: "castle", place: "tower" },
    { from: "castle", at: [350, 670], to: "forest" },
  ] as const;
  const world = defineWorld({ start: "cave", levels, scenes: { castle: "Boss" }, doors });

  it("by hand, to a level that is not the one of the scene, is refused with both names", async () => {
    const game = await play(world);
    await expect(
      game.scenes.replace("Level", { level: "forest", place: "gate" }),
    ).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining(
        'asked for {"level":"forest","place":"gate"}, and it made {"level":"cave"}',
      ),
    });
    expect(game.now()).toEqual(["cave", 0, 280]);
  });

  it("by hand, with no name, is refused while another level than the start is there", async () => {
    const start = defineWorld({
      start: "cave",
      levels,
      doors: [{ from: "cave", at, to: "forest" }],
    });
    const game = await play(start);
    await game.walk();
    await expect(game.scenes.replace("Level")).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
    });
    expect(game.now()[0]).toBe("forest");
  });

  it("a `back()` to a scene that plays another level now is refused", async () => {
    const game = await play(world);
    await game.scenes.push("Boss");
    await game.walk();
    expect([game.now()[0], game.scenes.history]).toEqual(["forest", ["Level", "Level"]]);
    await expect(game.scenes.back()).rejects.toMatchObject({ code: "PLATFORMER:WORLD_MOVE" });
    expect(game.now()).toEqual(["forest", 0, 480]);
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

  it("by hand, to another place of the level that is there, is refused", async () => {
    const game = await play(world);
    await expect(
      game.scenes.replace("Level", { level: "cave", place: "well" }),
    ).rejects.toMatchObject({ code: "PLATFORMER:WORLD_MOVE" });
    expect(game.now()).toEqual(["cave", 0, 280]);
  });

  it("a door is nothing for a move that was asked before it, to another scene", async () => {
    let wait: Promise<true> | true = true;
    let answer: (value: true) => void = () => undefined;
    const game = await play(world, { level: { canEnter: () => wait } });
    wait = new Promise((resolve) => (answer = resolve));
    const byHand = game.scenes.replace("Level");
    await game.walk();
    answer(true);
    expect(await byHand).toMatchObject({ ok: true });
    await settle(game.world);
    expect(game.shown.map(({ level }) => level)).toEqual(["cave", "cave", "castle"]);
    expect(game.now()).toEqual(["castle", 250, 680]);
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

describe("a level that is not in this build", () => {
  const more: { attic?: WorldLevel } = {};
  const all = { ...levels, ...more };

  it("as the start: the error names it", async () => {
    const world = defineWorld({ start: "attic", levels: all, doors: [] });
    await expect(play(world)).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining('The world has no level "attic".'),
    });
  });

  it("behind a door: the error names it, and the hero stays in its level", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const doors = [{ from: "cave", at, to: "attic" }] as const;
    const game = await play(defineWorld({ start: "cave", levels: all, doors }));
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
    const scene = defineScene(name, () => void useWorldLevel(world, cast));
    await startScenes(engine, (registry) => registry.register(scene), name);
    return engine.run(() => useScenes().current);
  };

  it("in a scene that no level is for, says what to write", async () => {
    expect(await enter("Play")).toBe("Play");
    await expect(enter("Main")).rejects.toMatchObject({
      code: "PLATFORMER:WORLD_MOVE",
      message: expect.stringContaining('No level of the world is for the scene "Main".'),
    });
    await expect(enter("Main")).rejects.toThrow('Write `scene: "Main"` in `defineWorld`.');
  });

  it("outside a scene, names itself", async () => {
    const { engine } = await openWorld();
    const call = () => engine.run(() => useWorldLevel(world, cast));
    expect(call).toThrow(expect.objectContaining({ code: "CORE:OUTSIDE_SCENE_CONTEXT" }));
    expect(call).toThrow(/useWorldLevel/);
  });
});
